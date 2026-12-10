import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export interface ShootingStarTrigger {
  xNorm: number; // -1..1 horizontal screen space
  yNorm: number; // -1..1 vertical screen space
  seq: number;
}

interface StarrySky3DCanvasProps {
  scrollPctRef: React.RefObject<number>;
  nebulaTint?: string;
  unlockedDays?: number[];
  daysLeft?: number;
  hostUnlockAll?: boolean;
  shootingStarTrigger?: ShootingStarTrigger | null;
  onUnavailable?: () => void;
}

function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) return false;
    const raw = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
    return /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(
      raw
    );
  } catch {
    return false;
  }
}

function createRadialStarTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,252,235,0.92)');
    g.addColorStop(0.55, 'rgba(254,240,138,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createNebulaCloudTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g1 = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g1.addColorStop(0, 'rgba(255,255,255,0.24)');
    g1.addColorStop(0.45, 'rgba(255,255,255,0.09)');
    g1.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, size, size);

    const g2 = ctx.createRadialGradient(48, 56, 2, 52, 56, 40);
    g2.addColorStop(0, 'rgba(254,240,138,0.12)');
    g2.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function resolveNebulaColorHex(fallback = '#ffffff'): THREE.Color {
  if (typeof document !== 'undefined') {
    const cssVal = getComputedStyle(document.documentElement)
      .getPropertyValue('--nebula-color')
      .trim();
    if (/^#[0-9a-fA-F]{6}$/.test(cssVal)) {
      return new THREE.Color(cssVal);
    }
  }
  return new THREE.Color(fallback);
}

const _upVec = new THREE.Vector3(0, 1, 0);
const _dirVec = new THREE.Vector3();
const _originVec = new THREE.Vector3();
const _targetVec = new THREE.Vector3();
const _scratchColor = new THREE.Color();

export function StarrySky3DCanvas({
  scrollPctRef,
  nebulaTint = '#ffffff',
  unlockedDays = [],
  daysLeft = 12,
  hostUnlockAll = false,
  shootingStarTrigger = null,
  onUnavailable,
}: StarrySky3DCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const pointerTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const nebulaColorRef = useRef<THREE.Color>(resolveNebulaColorHex(nebulaTint));
  const unlockStateRef = useRef<{
    unlockedSet: Set<number>;
    daysLeft: number;
    hostUnlockAll: boolean;
  }>({
    unlockedSet: new Set(unlockedDays),
    daysLeft,
    hostUnlockAll,
  });
  const pendingLaunchRef = useRef<ShootingStarTrigger | null>(null);

  useEffect(() => {
    nebulaColorRef.current = resolveNebulaColorHex(nebulaTint);
  }, [nebulaTint]);

  useEffect(() => {
    unlockStateRef.current = {
      unlockedSet: new Set(unlockedDays),
      daysLeft,
      hostUnlockAll,
    };
  }, [unlockedDays, daysLeft, hostUnlockAll]);

  useEffect(() => {
    if (shootingStarTrigger) {
      pendingLaunchRef.current = shootingStarTrigger;
    }
  }, [shootingStarTrigger]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onUnavailable?.();
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onUnavailable?.();
      return;
    }

    const softwareGl = detectSoftwareGl(renderer);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(
      softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75)
    );
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      54,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.5,
      120
    );
    camera.position.set(0, 0, 12);

    const starTex = createRadialStarTexture();
    const nebulaTex = createNebulaCloudTexture();

    const disposables: Array<{ dispose: () => void }> = [starTex, nebulaTex];

    const buildStarLayer = (
      count: number,
      zRange: [number, number],
      spreadXY: [number, number],
      pointSize: number,
      baseOpacity: number,
      warmRatio: number,
      seedOffset: number
    ) => {
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const cool = new THREE.Color('#f8fafc');
      const ivory = new THREE.Color('#fffefa');
      const warm = new THREE.Color('#fef08a');
      const gold = new THREE.Color('#facc15');
      const c = new THREE.Color();

      for (let i = 0; i < count; i++) {
        const rx = seededRand(seedOffset + i * 3 + 1);
        const ry = seededRand(seedOffset + i * 3 + 2);
        const rz = seededRand(seedOffset + i * 3 + 3);
        positions[i * 3] = (rx - 0.5) * spreadXY[0];
        positions[i * 3 + 1] = (ry - 0.5) * spreadXY[1] - 4;
        positions[i * 3 + 2] = zRange[0] + rz * (zRange[1] - zRange[0]);

        const pick = seededRand(seedOffset + i * 7 + 9);
        if (pick < warmRatio * 0.45) {
          c.copy(gold);
        } else if (pick < warmRatio) {
          c.copy(warm);
        } else if (pick < 0.72) {
          c.copy(ivory);
        } else {
          c.copy(cool);
        }
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.PointsMaterial({
        size: pointSize,
        map: starTex,
        transparent: true,
        opacity: baseOpacity,
        vertexColors: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      });

      disposables.push(geo, mat);
      return new THREE.Points(geo, mat);
    };

    const deepCount = softwareGl ? 180 : 380;
    const midCount = softwareGl ? 90 : 185;
    const glintCount = softwareGl ? 24 : 52;

    const deepLayer = buildStarLayer(deepCount, [-44, -18], [76, 64], 0.34, 0.72, 0.2, 100);
    const midLayer = buildStarLayer(midCount, [-18, -6], [46, 44], 0.42, 0.85, 0.36, 900);
    const glintLayer = buildStarLayer(glintCount, [-6, 3], [28, 30], 0.52, 0.9, 0.7, 2100);

    scene.add(deepLayer, midLayer, glintLayer);

    // ------------------------------------------------------------------------
    // 12-Day 3D Pulsing Constellation Arc (lights up & pulses as days unlock)
    // ------------------------------------------------------------------------
    const arcNodes: THREE.Vector3[] = [];
    const arcSprites: THREE.Sprite[] = [];
    const arcSegments: Array<{
      line: THREE.Line;
      mat: THREE.LineBasicMaterial;
      dayA: number;
      dayB: number;
      phase: number;
    }> = [];

    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const x = -11.5 + t * 23;
      const y = 3.8 + Math.sin(t * Math.PI) * 3.1 + Math.sin(t * Math.PI * 3) * 0.45;
      const z = -11.5 - Math.sin(t * Math.PI) * 3.8;
      const pos = new THREE.Vector3(x, y, z);
      arcNodes.push(pos);

      const nodeMat = new THREE.SpriteMaterial({
        map: starTex,
        color: 0xfef08a,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      disposables.push(nodeMat);
      const sprite = new THREE.Sprite(nodeMat);
      sprite.position.copy(pos);
      sprite.scale.set(0.45, 0.45, 1);
      scene.add(sprite);
      arcSprites.push(sprite);
    }

    for (let i = 0; i < 11; i++) {
      const dayA = 12 - i;
      const dayB = 12 - (i + 1);
      const segGeo = new THREE.BufferGeometry().setFromPoints([
        arcNodes[i],
        arcNodes[i + 1],
      ]);
      const segMat = new THREE.LineBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.1,
        blending: THREE.AdditiveBlending,
      });
      disposables.push(segGeo, segMat);
      const line = new THREE.Line(segGeo, segMat);
      scene.add(line);
      arcSegments.push({
        line,
        mat: segMat,
        dayA,
        dayB,
        phase: i * 0.55,
      });
    }

    // ------------------------------------------------------------------------
    // Interactive 3D Shooting Stars / Meteors Pool
    // ------------------------------------------------------------------------
    const tailGeo = new THREE.ConeGeometry(0.055, 1.0, 8, 1, true);
    // Align cone tip (+Y) toward origin and tail trailing behind (-Y)
    tailGeo.translate(0, -0.5, 0);
    disposables.push(tailGeo);

    const sparkCount = 10;
    interface ShootingStarSlot {
      active: boolean;
      age: number;
      maxAge: number;
      group: THREE.Group;
      headSprite: THREE.Sprite;
      headMat: THREE.SpriteMaterial;
      tailMesh: THREE.Mesh;
      tailMat: THREE.MeshBasicMaterial;
      sparks: THREE.Points;
      sparkMat: THREE.PointsMaterial;
      pos: THREE.Vector3;
      vel: THREE.Vector3;
      tailLength: number;
      interactive: boolean;
    }

    const meteorSlots: ShootingStarSlot[] = Array.from({ length: 7 }, () => {
      const group = new THREE.Group();
      group.visible = false;

      const headMat = new THREE.SpriteMaterial({
        map: starTex,
        color: 0xfffefa,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const headSprite = new THREE.Sprite(headMat);
      headSprite.scale.set(0.85, 0.85, 1);

      const tailMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const tailMesh = new THREE.Mesh(tailGeo, tailMat);

      const sparkPos = new Float32Array(sparkCount * 3);
      for (let k = 0; k < sparkCount; k++) {
        sparkPos[k * 3] = (Math.random() - 0.5) * 0.22;
        sparkPos[k * 3 + 1] = -(0.35 + k * 0.32);
        sparkPos[k * 3 + 2] = (Math.random() - 0.5) * 0.16;
      }
      const sparkGeo = new THREE.BufferGeometry();
      sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
      const sparkMat = new THREE.PointsMaterial({
        size: 0.22,
        map: starTex,
        color: 0xfacc15,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sparks = new THREE.Points(sparkGeo, sparkMat);

      disposables.push(headMat, tailMat, sparkGeo, sparkMat);
      group.add(tailMesh, sparks, headSprite);
      scene.add(group);

      return {
        active: false,
        age: 0,
        maxAge: 1.15,
        group,
        headSprite,
        headMat,
        tailMesh,
        tailMat,
        sparks,
        sparkMat,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        tailLength: 4.5,
        interactive: false,
      };
    });

    const spawnShootingStar = (opts?: {
      xNorm?: number;
      yNorm?: number;
      interactive?: boolean;
    }) => {
      const slot =
        meteorSlots.find((m) => !m.active) ??
        meteorSlots.reduce((oldest, cur) => (cur.age > oldest.age ? cur : oldest));

      const isInteractive = Boolean(opts?.interactive);
      slot.active = true;
      slot.age = 0;
      slot.maxAge = isInteractive ? 1.35 : 0.95 + Math.random() * 0.55;
      slot.interactive = isInteractive;
      slot.tailLength = isInteractive ? 5.8 : 3.6 + Math.random() * 2.2;

      if (isInteractive && opts?.xNorm !== undefined && opts?.yNorm !== undefined) {
        _originVec.set(opts.xNorm, opts.yNorm, 0.5).unproject(camera);
        _dirVec.copy(_originVec).sub(camera.position).normalize();
        const tPlane = (-8.5 - camera.position.z) / Math.min(-0.15, _dirVec.z);
        _targetVec.copy(camera.position).addScaledVector(_dirVec, tPlane);
        slot.pos.copy(_targetVec);
        // Streak briskly across the night sky away from click toward right/lower-right or diagonal
        const dirSign = opts.xNorm > 0.2 ? -1 : 1;
        slot.vel.set(
          dirSign * (13 + Math.random() * 5),
          -(5.5 + Math.random() * 4.5),
          -3.5 - Math.random() * 3.0
        );
      } else {
        const camY = camera.position.y;
        const fromLeft = Math.random() > 0.35;
        slot.pos.set(
          fromLeft ? -14 - Math.random() * 5 : 14 + Math.random() * 5,
          camY + 4 + Math.random() * 6,
          -10 - Math.random() * 12
        );
        slot.vel.set(
          (fromLeft ? 1 : -1) * (14 + Math.random() * 7),
          -(6 + Math.random() * 5),
          -2 + Math.random() * 2
        );
      }

      slot.headMat.color.setHex(isInteractive ? 0xfef9c3 : 0xffffff);
      slot.tailMat.color.setHex(isInteractive ? 0xfacc15 : 0xfef08a);
      slot.sparkMat.color.setHex(isInteractive ? 0xfacc15 : 0xfde047);

      slot.group.position.copy(slot.pos);
      _dirVec.copy(slot.vel).normalize();
      slot.group.quaternion.setFromUnitVectors(_upVec, _dirVec);
      slot.group.visible = true;
    };

    const nebulaSpecs = [
      { x: -7.5, y: 3.5, z: -16, scale: 14, baseOpacity: 0.24 },
      { x: 8.2, y: -1.5, z: -20, scale: 16, baseOpacity: 0.2 },
      { x: -3.2, y: -9.5, z: -15, scale: 13, baseOpacity: 0.22 },
      { x: 5.5, y: -15.5, z: -18, scale: 15, baseOpacity: 0.18 },
    ];
    const nebulaSprites: Array<{ sprite: THREE.Sprite; baseOpacity: number; phase: number }> = [];
    nebulaSpecs.forEach((spec, idx) => {
      const mat = new THREE.SpriteMaterial({
        map: nebulaTex,
        color: nebulaColorRef.current.clone(),
        transparent: true,
        opacity: spec.baseOpacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      disposables.push(mat);
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(spec.x, spec.y, spec.z);
      sprite.scale.set(spec.scale * 1.45, spec.scale * 0.9, 1);
      scene.add(sprite);
      nebulaSprites.push({ sprite, baseOpacity: spec.baseOpacity, phase: idx * 1.4 });
    });

    const syncSize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    syncSize();

    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    const mo = new MutationObserver(() => {
      nebulaColorRef.current = resolveNebulaColorHex(nebulaTint);
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style'],
    });

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
      pointerTargetRef.current.x = nx;
      pointerTargetRef.current.y = ny;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let prevTime = performance.now();
    let elapsed = 0;
    let nextAmbientMeteorAt = 1.4;
    let lastTriggeredSeq = -1;

    const scheduleNext = (drawMs: number) => {
      if (disposed) return;
      if (softwareGl) {
        const delay = Math.max(24, Math.min(80, Math.round(drawMs * 1.5)));
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(tick);
        }, delay);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      if (document.visibilityState === 'hidden' || contextLost) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(tick);
        }, 250);
        prevTime = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      elapsed += dt;

      const tStart = performance.now();

      const scrollPct = scrollPctRef.current ?? 0;
      const targetCamX = pointerTargetRef.current.x * 0.45;
      const targetCamY = -scrollPct * 12.5 + pointerTargetRef.current.y * 0.28;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 3.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 4.2, dt);
      camera.lookAt(
        camera.position.x * 0.35,
        camera.position.y - 0.8,
        -12
      );

      deepLayer.rotation.z = elapsed * 0.004;
      midLayer.rotation.z = -elapsed * 0.007;
      glintLayer.rotation.z = elapsed * 0.011;

      const glintMat = glintLayer.material as THREE.PointsMaterial;
      glintMat.opacity = 0.72 + Math.sin(elapsed * 1.7) * 0.18;

      // Update 12-day pulsing 3D constellation arc
      const uState = unlockStateRef.current;
      const arcOffsetY = camera.position.y * 0.35;
      for (let i = 0; i < 12; i++) {
        const dayNum = 12 - i;
        const isUnlocked =
          uState.hostUnlockAll ||
          uState.unlockedSet.has(dayNum) ||
          uState.daysLeft <= dayNum;
        const sp = arcSprites[i];
        const spMat = sp.material as THREE.SpriteMaterial;
        sp.position.y = arcNodes[i].y + arcOffsetY;
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.8 - i * 0.45);
        const s = isUnlocked ? 0.62 + pulse * 0.36 : 0.28;
        sp.scale.set(s, s, 1);
        spMat.opacity = isUnlocked ? 0.68 + pulse * 0.32 : 0.2;
        spMat.color.setHex(isUnlocked ? 0xfef08a : 0x94a3b8);
      }

      for (let i = 0; i < arcSegments.length; i++) {
        const seg = arcSegments[i];
        const aOpen =
          uState.hostUnlockAll ||
          uState.unlockedSet.has(seg.dayA) ||
          uState.daysLeft <= seg.dayA;
        const bOpen =
          uState.hostUnlockAll ||
          uState.unlockedSet.has(seg.dayB) ||
          uState.daysLeft <= seg.dayB;
        seg.line.position.y = arcOffsetY;
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.5 - seg.phase);
        if (aOpen && bOpen) {
          seg.mat.opacity = 0.42 + pulse * 0.52;
          seg.mat.color.setHex(0xfacc15);
        } else if (aOpen || bOpen) {
          seg.mat.opacity = 0.18 + pulse * 0.22;
          seg.mat.color.setHex(0xfef08a);
        } else {
          seg.mat.opacity = 0.06;
          seg.mat.color.setHex(0xffffff);
        }
      }

      // Check interactive shooting star trigger
      const req = pendingLaunchRef.current;
      if (req && req.seq !== lastTriggeredSeq) {
        lastTriggeredSeq = req.seq;
        spawnShootingStar({
          xNorm: req.xNorm,
          yNorm: req.yNorm,
          interactive: true,
        });
      }

      // Periodic natural shooting stars
      if (elapsed >= nextAmbientMeteorAt) {
        spawnShootingStar({ interactive: false });
        nextAmbientMeteorAt = elapsed + 2.4 + Math.random() * 2.8;
      }

      // Advance active shooting stars
      for (let i = 0; i < meteorSlots.length; i++) {
        const m = meteorSlots[i];
        if (!m.active) continue;
        m.age += dt;
        const progress = m.age / m.maxAge;
        if (progress >= 1) {
          m.active = false;
          m.group.visible = false;
          continue;
        }
        m.pos.addScaledVector(m.vel, dt);
        m.group.position.copy(m.pos);

        // Fade in briskly then taper out cleanly
        const alpha =
          progress < 0.16
            ? progress / 0.16
            : Math.max(0, 1 - (progress - 0.16) / 0.84);
        const lenScale = m.tailLength * (0.45 + Math.sin(progress * Math.PI) * 0.75);
        m.tailMesh.scale.set(
          m.interactive ? 1.35 : 0.95,
          lenScale,
          m.interactive ? 1.35 : 0.95
        );
        const headSize = (m.interactive ? 1.35 : 0.85) * (0.65 + alpha * 0.55);
        m.headSprite.scale.set(headSize, headSize, 1);

        m.headMat.opacity = alpha;
        m.tailMat.opacity = alpha * (m.interactive ? 0.82 : 0.65);
        m.sparkMat.opacity = alpha * 0.85;
      }

      _scratchColor.copy(nebulaColorRef.current);
      for (let i = 0; i < nebulaSprites.length; i++) {
        const entry = nebulaSprites[i];
        const mat = entry.sprite.material as THREE.SpriteMaterial;
        mat.color.lerp(_scratchColor, Math.min(1, dt * 4));
        mat.opacity =
          entry.baseOpacity * (0.78 + Math.sin(elapsed * 0.42 + entry.phase) * 0.22);
      }

      renderer.render(scene, camera);
      const drawMs = performance.now() - tStart;
      scheduleNext(drawMs);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      for (const d of disposables) {
        d.dispose();
      }
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, [scrollPctRef, nebulaTint, onUnavailable]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none"
    />
  );
}
