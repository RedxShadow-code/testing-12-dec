export type WaxShatterVariant = 'crimson' | 'gold' | 'charcoal';

export interface WaxShatterOptions {
  originX: number;
  originY: number;
  radius: number;
  variant?: WaxShatterVariant;
}

interface WaxPalette {
  base: string;
  lit: string;
  darkWall: string;
  fractureEdge: string;
  stampAccent: string;
  crumbColors: string[];
  sparkColors: string[];
}

const WAX_PALETTES: Record<WaxShatterVariant, WaxPalette> = {
  crimson: {
    base: '#991b1b',
    lit: '#dc2626',
    darkWall: '#450a0a',
    fractureEdge: '#ef4444',
    stampAccent: '#fef08a',
    crumbColors: ['#b91c1c', '#7f1d1d', '#dc2626', '#f97316', '#fef08a'],
    sparkColors: ['#fef08a', '#fde047', '#fb923c', '#fffefa'],
  },
  gold: {
    base: '#b45309',
    lit: '#d97706',
    darkWall: '#451a03',
    fractureEdge: '#f59e0b',
    stampAccent: '#fffefa',
    crumbColors: ['#ca8a04', '#92400e', '#facc15', '#fde047', '#fffefa'],
    sparkColors: ['#fffefa', '#fef08a', '#facc15', '#fbbf24'],
  },
  charcoal: {
    base: '#262626',
    lit: '#404040',
    darkWall: '#0a0a0a',
    fractureEdge: '#dc2626',
    stampAccent: '#facc15',
    crumbColors: ['#171717', '#404040', '#525252', '#dc2626', '#facc15'],
    sparkColors: ['#facc15', '#ef4444', '#fde047', '#fffefa'],
  },
};

interface Point2D {
  x: number;
  y: number;
}

interface WaxChunk {
  /** Local polygon vertices around centroid (0,0) */
  points: Point2D[];
  /** Optional inner stamped arc points for realism */
  stampArc?: Point2D[];
  /** Screen position (x, y) and height above paper surface (z >= 0) */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** 3D Euler orientation in radians */
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  /** Extruded 3D thickness in px */
  thickness: number;
  /** Virtual paper resting floor Y */
  floorY: number;
  bounces: number;
  maxBounces: number;
  age: number;
  life: number;
  colorTone: number;
  palette: WaxPalette;
}

interface WaxCrumb {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  aspect: number;
  angle: number;
  vAngle: number;
  flutterPhase: number;
  flutterFreq: number;
  drag: number;
  gravity: number;
  color: string;
  age: number;
  life: number;
  isSpark: boolean;
}

interface FractureFlash {
  x: number;
  y: number;
  radius: number;
  age: number;
  life: number;
  rays: Array<{ pts: Point2D[] }>;
  palette: WaxPalette;
}

class WaxShatterEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId: number | null = null;
  private lastTime = 0;
  private dpr = 1;
  private width = 0;
  private height = 0;

  private chunks: WaxChunk[] = [];
  private crumbs: WaxCrumb[] = [];
  private flashes: FractureFlash[] = [];

  private handleResize = () => {
    this.syncCanvasSize();
  };

  private ensureCanvas(): boolean {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return false;
    }
    if (!this.canvas) {
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.position = 'fixed';
      canvas.style.inset = '0';
      canvas.style.width = '100vw';
      canvas.style.height = '100vh';
      canvas.style.pointerEvents = 'none';
      canvas.style.zIndex = '95';
      document.body.appendChild(canvas);
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      window.addEventListener('resize', this.handleResize, { passive: true });
    }
    this.syncCanvasSize();
    return Boolean(this.ctx);
  }

  private syncCanvasSize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (this.dpr !== dpr || this.width !== w || this.height !== h) {
      this.dpr = dpr;
      this.width = w;
      this.height = h;
      this.canvas.width = Math.max(1, Math.floor(w * dpr));
      this.canvas.height = Math.max(1, Math.floor(h * dpr));
    }
  }

  private teardownIfIdle() {
    if (
      this.chunks.length > 0 ||
      this.crumbs.length > 0 ||
      this.flashes.length > 0
    ) {
      return;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.canvas) {
      window.removeEventListener('resize', this.handleResize);
      this.canvas.remove();
      this.canvas = null;
      this.ctx = null;
    }
  }

  public spawn({
    originX,
    originY,
    radius,
    variant = 'crimson',
  }: WaxShatterOptions) {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    if (!this.ensureCanvas()) return;

    const palette = WAX_PALETTES[variant];
    const safeRadius = Math.max(18, Math.min(80, radius));
    const scale = safeRadius / 36;

    // 1. Impact fracture rays & shock ring
    const rayCount = 7;
    const rays: Array<{ pts: Point2D[] }> = [];
    for (let i = 0; i < rayCount; i++) {
      const baseAngle = (i / rayCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const pts: Point2D[] = [{ x: 0, y: 0 }];
      const segs = 3;
      for (let s = 1; s <= segs; s++) {
        const dist = (safeRadius * 1.15 * s) / segs;
        const jitterAngle = baseAngle + (Math.random() - 0.5) * 0.42;
        pts.push({
          x: Math.cos(jitterAngle) * dist,
          y: Math.sin(jitterAngle) * dist,
        });
      }
      rays.push({ pts });
    }
    this.flashes.push({
      x: originX,
      y: originY,
      radius: safeRadius,
      age: 0,
      life: 0.26,
      rays,
      palette,
    });

    // 2. Outer ring + inner ring 3D fractured wax chunks
    const ringSectors = 10;
    const baseRotation = Math.random() * Math.PI * 2;
    for (let i = 0; i < ringSectors; i++) {
      const a0 = baseRotation + (i / ringSectors) * Math.PI * 2;
      const a1 =
        baseRotation + ((i + 1) / ringSectors) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const midA = (a0 + a1) * 0.5;

      const innerR = safeRadius * (0.34 + Math.random() * 0.16);
      const outerR = safeRadius * (0.94 + Math.random() * 0.16);

      // Build irregular 5-vertex scalloped outer wax chunk
      const rawVerts: Point2D[] = [
        { x: Math.cos(a0) * innerR, y: Math.sin(a0) * innerR },
        { x: Math.cos(a0) * outerR, y: Math.sin(a0) * outerR },
        {
          x: Math.cos(midA) * (outerR * (1.03 + Math.random() * 0.08)),
          y: Math.sin(midA) * (outerR * (1.03 + Math.random() * 0.08)),
        },
        { x: Math.cos(a1) * outerR, y: Math.sin(a1) * outerR },
        { x: Math.cos(a1) * innerR, y: Math.sin(a1) * innerR },
      ];

      const cx = rawVerts.reduce((acc, p) => acc + p.x, 0) / rawVerts.length;
      const cy = rawVerts.reduce((acc, p) => acc + p.y, 0) / rawVerts.length;
      const localVerts = rawVerts.map((p) => ({ x: p.x - cx, y: p.y - cy }));

      // Stamped inner border arc for chunks near the embossed rim
      const stampR = safeRadius * 0.62;
      const stampArc: Point2D[] | undefined =
        i % 2 === 0
          ? [
              {
                x: Math.cos(a0 + 0.06) * stampR - cx,
                y: Math.sin(a0 + 0.06) * stampR - cy,
              },
              {
                x: Math.cos(midA) * stampR - cx,
                y: Math.sin(midA) * stampR - cy,
              },
              {
                x: Math.cos(a1 - 0.06) * stampR - cx,
                y: Math.sin(a1 - 0.06) * stampR - cy,
              },
            ]
          : undefined;

      const speed = (135 + Math.random() * 175) * Math.max(0.78, scale);
      const spreadA = midA + (Math.random() - 0.5) * 0.36;

      this.chunks.push({
        points: localVerts,
        stampArc,
        x: originX + cx * 0.85,
        y: originY + cy * 0.85,
        z: 4 + Math.random() * 10,
        vx: Math.cos(spreadA) * speed,
        vy: Math.sin(spreadA) * speed - (65 + Math.random() * 75),
        vz: 155 + Math.random() * 195,
        rx: (Math.random() - 0.5) * 0.4,
        ry: (Math.random() - 0.5) * 0.4,
        rz: (Math.random() - 0.5) * 0.25,
        vrx: (Math.random() - 0.5) * 14,
        vry: (Math.random() - 0.5) * 14,
        vrz: (Math.random() - 0.5) * 11,
        thickness: (4.2 + Math.random() * 2.2) * Math.max(0.75, scale),
        floorY: originY + safeRadius * (1.85 + Math.random() * 1.45),
        bounces: 0,
        maxBounces: 2,
        age: 0,
        life: 1.08 + Math.random() * 0.35,
        colorTone: (Math.random() - 0.5) * 0.16,
        palette,
      });
    }

    // 3. Inner core wax splinters (9 angular brittle chunks popping forward)
    const coreCount = 9;
    for (let i = 0; i < coreCount; i++) {
      const a0 = (i / coreCount) * Math.PI * 2 + Math.random() * 0.3;
      const sides = 3 + (i % 2);
      const chunkR = safeRadius * (0.14 + Math.random() * 0.14);
      const localVerts: Point2D[] = [];
      for (let v = 0; v < sides; v++) {
        const va = (v / sides) * Math.PI * 2 + Math.random() * 0.45;
        const vr = chunkR * (0.65 + Math.random() * 0.55);
        localVerts.push({ x: Math.cos(va) * vr, y: Math.sin(va) * vr });
      }
      const speed = (170 + Math.random() * 210) * Math.max(0.75, scale);
      const dist = safeRadius * (0.1 + Math.random() * 0.25);

      this.chunks.push({
        points: localVerts,
        x: originX + Math.cos(a0) * dist,
        y: originY + Math.sin(a0) * dist,
        z: 8 + Math.random() * 12,
        vx: Math.cos(a0) * speed,
        vy: Math.sin(a0) * speed - (95 + Math.random() * 90),
        vz: 210 + Math.random() * 220,
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
        rz: Math.random() * Math.PI,
        vrx: (Math.random() - 0.5) * 20,
        vry: (Math.random() - 0.5) * 20,
        vrz: (Math.random() - 0.5) * 16,
        thickness: (3.1 + Math.random() * 1.8) * Math.max(0.75, scale),
        floorY: originY + safeRadius * (1.65 + Math.random() * 1.7),
        bounces: 0,
        maxBounces: 2,
        age: 0,
        life: 0.96 + Math.random() * 0.32,
        colorTone: (Math.random() - 0.5) * 0.2,
        palette,
      });
    }

    // 4. Fine brittle wax flakes & powder motes
    const crumbCount = 34;
    for (let i = 0; i < crumbCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = Math.random() * safeRadius * 0.72;
      const speed = (140 + Math.random() * 310) * Math.max(0.75, scale);
      this.crumbs.push({
        x: originX + Math.cos(a) * dist,
        y: originY + Math.sin(a) * dist,
        z: 2 + Math.random() * 14,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - (40 + Math.random() * 120),
        vz: 70 + Math.random() * 160,
        size: (1.6 + Math.random() * 2.8) * Math.max(0.8, scale),
        aspect: 0.5 + Math.random() * 0.85,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 18,
        flutterPhase: Math.random() * Math.PI * 2,
        flutterFreq: 7 + Math.random() * 8,
        drag: 0.90 + Math.random() * 0.04,
        gravity: 340 + Math.random() * 220,
        color: palette.crumbColors[i % palette.crumbColors.length],
        age: 0,
        life: 0.65 + Math.random() * 0.45,
        isSpark: false,
      });
    }

    // 5. Fast warm fissure sparks at impact moment
    const sparkCount = 12;
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = (220 + Math.random() * 260) * Math.max(0.78, scale);
      this.crumbs.push({
        x: originX + Math.cos(a) * safeRadius * 0.25,
        y: originY + Math.sin(a) * safeRadius * 0.25,
        z: 6,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 35,
        vz: 90,
        size: 1.8 + Math.random() * 1.8,
        aspect: 1,
        angle: a,
        vAngle: 0,
        flutterPhase: 0,
        flutterFreq: 0,
        drag: 0.86,
        gravity: 110,
        color: palette.sparkColors[i % palette.sparkColors.length],
        age: 0,
        life: 0.22 + Math.random() * 0.14,
        isSpark: true,
      });
    }

    if (this.rafId === null) {
      this.lastTime = performance.now();
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  }

  private tick = (now: number) => {
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.max(0.001, Math.min(0.033, rawDt));

    this.update(dt);
    this.render();

    if (
      this.chunks.length > 0 ||
      this.crumbs.length > 0 ||
      this.flashes.length > 0
    ) {
      this.rafId = window.requestAnimationFrame(this.tick);
    } else {
      this.rafId = null;
      this.teardownIfIdle();
    }
  };

  private update(dt: number) {
    // Update flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.age += dt;
      if (f.age >= f.life) {
        this.flashes.splice(i, 1);
      }
    }

    // Update 3D chunks
    const airDrag = Math.pow(0.985, dt * 60);
    const zGravity = 920;
    const yGravity = 680;

    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i];
      c.age += dt;
      if (c.age >= c.life) {
        this.chunks.splice(i, 1);
        continue;
      }

      c.vx *= airDrag;
      c.vy = c.vy * airDrag + yGravity * dt;
      c.vz -= zGravity * dt;

      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;

      c.rx += c.vrx * dt;
      c.ry += c.vry * dt;
      c.rz += c.vrz * dt;

      // Bounce off virtual paper surface in Z
      if (c.z <= 0) {
        c.z = 0;
        if (c.vz < -45 && c.bounces < c.maxBounces) {
          c.vz = -c.vz * 0.34;
          c.vx *= 0.78;
          c.vy *= 0.78;
          c.vrx *= 0.58;
          c.vry *= 0.58;
          c.vrz *= 0.72;
          c.bounces++;
        } else {
          c.vz = 0;
          c.vx *= Math.pow(0.92, dt * 60);
          c.vrx *= Math.pow(0.84, dt * 60);
          c.vry *= Math.pow(0.84, dt * 60);
        }
      }

      // Soft lower envelope shelf bounce in Y
      if (c.y >= c.floorY && c.vy > 0) {
        c.y = c.floorY;
        if (c.vy > 48 && c.bounces < c.maxBounces) {
          c.vy = -c.vy * 0.28;
          c.vx *= 0.72;
          c.vrz *= 0.65;
          c.bounces++;
        } else {
          c.vy = 0;
          c.vx *= Math.pow(0.86, dt * 60);
          c.vrx *= Math.pow(0.8, dt * 60);
          c.vry *= Math.pow(0.8, dt * 60);
          c.vrz *= Math.pow(0.8, dt * 60);
        }
      }
    }

    // Update crumbs & sparks
    for (let i = this.crumbs.length - 1; i >= 0; i--) {
      const p = this.crumbs[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.crumbs.splice(i, 1);
        continue;
      }

      const d = Math.pow(p.drag, dt * 60);
      p.vx *= d;
      p.vy = p.vy * d + p.gravity * dt;
      p.vz = Math.max(-180, p.vz - 520 * dt);

      const flutter = p.isSpark
        ? 0
        : Math.sin(p.age * p.flutterFreq + p.flutterPhase) * 26 * dt;

      p.x += p.vx * dt + flutter;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.angle += p.vAngle * dt;
    }
  }

  private render() {
    const ctx = this.ctx;
    if (!ctx) return;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Render impact shockwave & luminous fracture fissure flashes
    for (const f of this.flashes) {
      const t = f.age / f.life;
      const ease = 1 - Math.pow(1 - t, 3);
      const alpha = Math.max(0, 1 - t);

      ctx.save();
      ctx.translate(f.x, f.y);

      // Subtle paper pressure ring
      ctx.beginPath();
      ctx.arc(0, 0, f.radius * (0.72 + ease * 1.15), 0, Math.PI * 2);
      ctx.strokeStyle = f.palette.fractureEdge;
      ctx.globalAlpha = alpha * 0.34;
      ctx.lineWidth = Math.max(1, 3.2 * (1 - t));
      ctx.stroke();

      // Jagged stress fracture rays
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const ray of f.rays) {
        ctx.beginPath();
        ray.pts.forEach((pt, idx) => {
          const scaleFactor = 0.65 + ease * 0.52;
          const rx = pt.x * scaleFactor;
          const ry = pt.y * scaleFactor;
          if (idx === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        });
        ctx.strokeStyle = f.palette.sparkColors[0];
        ctx.lineWidth = Math.max(0.8, 2.8 * (1 - t));
        ctx.stroke();
      }

      ctx.restore();
    }

    // 2. Sort 3D chunks back-to-front by Z height so popped shards overlap cleanly
    const sortedChunks = [...this.chunks].sort((a, b) => a.z - b.z);

    for (const c of sortedChunks) {
      const t = c.age / c.life;
      const alpha = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);
      if (alpha <= 0.01) continue;

      const persp = 1 + c.z * 0.0026;
      const cosRx = Math.cos(c.rx);
      const sinRx = Math.sin(c.rx);
      const cosRy = Math.cos(c.ry);
      const sinRy = Math.sin(c.ry);
      const cosRz = Math.cos(c.rz);
      const sinRz = Math.sin(c.rz);

      // Project local 2D polygon points with 3D pitch/yaw/roll
      const projectPt = (pt: Point2D): Point2D => {
        // 2D roll
        const x1 = pt.x * cosRz - pt.y * sinRz;
        const y1 = pt.x * sinRz + pt.y * cosRz;
        // Yaw (around Y) + Pitch (around X)
        const x2 = x1 * cosRy;
        const y2 = y1 * cosRx - x1 * sinRy * sinRx * 0.35;
        return {
          x: c.x + x2 * persp,
          y: c.y + y2 * persp,
        };
      };

      const topPts = c.points.map(projectPt);
      if (topPts.length < 3) continue;

      // Extrusion offset vector representing physical wax thickness
      const wallDx = -sinRy * c.thickness * 0.65 * persp;
      const wallDy =
        (Math.abs(cosRx) * 0.55 + Math.abs(sinRx) * 0.9 + 0.35) *
        c.thickness *
        persp;
      const wallPts = topPts.map((pt) => ({
        x: pt.x + wallDx,
        y: pt.y + wallDy,
      }));

      // Dynamic lighting factor based on tilt toward overhead top-left warm light
      const faceNormal = cosRx * cosRy;
      const isLit = faceNormal >= 0;

      ctx.save();

      // A) Elevation-sensitive paper shadow
      const shadowOx = 2.5 + c.z * 0.2;
      const shadowOy = 3.5 + c.z * 0.28;
      const shadowAlpha =
        alpha * Math.max(0.08, 0.34 / (1 + c.z * 0.018));
      ctx.globalAlpha = shadowAlpha;
      ctx.fillStyle = '#0a0a0a';
      ctx.beginPath();
      topPts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x + shadowOx, pt.y + shadowOy);
        else ctx.lineTo(pt.x + shadowOx, pt.y + shadowOy);
      });
      ctx.closePath();
      ctx.fill();

      // B) 3D extruded wax wall / fracture rim
      ctx.globalAlpha = alpha;
      ctx.fillStyle = c.palette.darkWall;
      ctx.strokeStyle = 'rgba(10, 10, 10, 0.65)';
      ctx.lineWidth = 0.9;
      for (let idx = 0; idx < topPts.length; idx++) {
        const nextIdx = (idx + 1) % topPts.length;
        ctx.beginPath();
        ctx.moveTo(topPts[idx].x, topPts[idx].y);
        ctx.lineTo(topPts[nextIdx].x, topPts[nextIdx].y);
        ctx.lineTo(wallPts[nextIdx].x, wallPts[nextIdx].y);
        ctx.lineTo(wallPts[idx].x, wallPts[idx].y);
        ctx.closePath();
        ctx.fill();
      }
      // Back cap fill for clean solid silhouette
      ctx.beginPath();
      wallPts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fill();

      // C) Top wax face with directional sheen
      ctx.beginPath();
      topPts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();

      const sheenShift = Math.max(-1, Math.min(1, -sinRy + sinRx * 0.5));
      if (isLit) {
        ctx.fillStyle =
          sheenShift > 0.22
            ? c.palette.lit
            : c.colorTone > 0.02
            ? c.palette.fractureEdge
            : c.palette.base;
      } else {
        // Underside of flipped wax chunk is matte dark wax
        ctx.fillStyle = c.palette.darkWall;
      }
      ctx.fill();

      // Crisp specular highlight rim along top-left fracture edge
      ctx.strokeStyle = isLit
        ? 'rgba(255, 254, 250, 0.34)'
        : 'rgba(255, 254, 250, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Dark ink outline matching handmade-paper style
      ctx.strokeStyle = 'rgba(10, 10, 10, 0.68)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // D) Optional stamped gold/cream arc on embossed rim chunks
      if (isLit && c.stampArc && c.stampArc.length >= 2) {
        const arcPts = c.stampArc.map(projectPt);
        ctx.beginPath();
        arcPts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.strokeStyle = c.palette.stampAccent;
        ctx.globalAlpha = alpha * 0.68;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }

      ctx.restore();
    }

    // 3. Render fine wax flakes, dry powder, and fissure sparks
    for (const p of this.crumbs) {
      const t = p.age / p.life;
      const alpha = p.isSpark
        ? Math.max(0, 1 - t)
        : t < 0.65
        ? 0.92
        : Math.max(0, 0.92 * (1 - (t - 0.65) / 0.35));
      if (alpha <= 0.01) continue;

      const persp = 1 + p.z * 0.002;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = alpha;

      if (p.isSpark) {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 2.1, p.size * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const w = p.size * persp;
        const h = p.size * p.aspect * persp;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(-w, -h * 0.4);
        ctx.lineTo(w * 0.6, -h);
        ctx.lineTo(w, h * 0.7);
        ctx.lineTo(-w * 0.4, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

const sharedWaxShatterEngine = new WaxShatterEngine();

export function spawnWaxShatter(options: WaxShatterOptions): void {
  sharedWaxShatterEngine.spawn(options);
}
