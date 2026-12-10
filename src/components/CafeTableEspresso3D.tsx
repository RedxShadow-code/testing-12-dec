import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface CafeTableEspresso3DProps {
  onSelectSpot?: () => void;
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

function createCoasterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#291f18';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.24)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 114, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 245, 224, 0.1)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < size; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
    }
    for (let j = 0; j < size; j += 6) {
      ctx.beginPath();
      ctx.moveTo(0, j);
      ctx.lineTo(size, j);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCremaTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
    g.addColorStop(0, '#4a2511');
    g.addColorStop(0.55, '#6b3818');
    g.addColorStop(0.84, '#b8763e');
    g.addColorStop(0.95, '#d99e5b');
    g.addColorStop(1, '#3b1c0b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(255, 232, 195, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(124, 124, 68, 0.4, Math.PI * 1.45);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSealFaceTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    g.addColorStop(0, '#facc15');
    g.addColorStop(0.75, '#ca8a04');
    g.addColorStop(1, '#854d0e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#5c3405';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 128, 102, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#422006';
    ctx.font = 'bold 104px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('27', 128, 134);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSteamWispTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255, 252, 240, 0.55)');
    g.addColorStop(0.45, 'rgba(255, 248, 225, 0.22)');
    g.addColorStop(1, 'rgba(255, 248, 225, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function CafeTableEspresso3D({
  onSelectSpot,
}: CafeTableEspresso3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hoveredRef = useRef(false);
  const clickPulseRef = useRef(0);
  const pointerTiltRef = useRef({ x: 0, y: 0 });
  const [fallbackActive, setFallbackActive] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    const softwareGl = detectSoftwareGl(renderer);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !softwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(
      softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0.3, 2.35, 3.65);
    camera.lookAt(0, 0.36, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [envRT];

    // Warm 3-point cafe table lighting
    const hemi = new THREE.HemisphereLight(0xfef3c7, 0x1c140f, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    keyLight.position.set(2.8, 4.4, 2.4);
    if (!softwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.camera.left = -2;
      keyLight.shadow.camera.right = 2;
      keyLight.shadow.camera.top = 2;
      keyLight.shadow.camera.bottom = -2;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xfacc15, 2.1, 8, 2);
    rimLight.position.set(-2.1, 1.5, -1.7);
    scene.add(rimLight);

    const coasterTex = createCoasterTexture();
    const cremaTex = createCremaTexture();
    const sealTex = createSealFaceTexture();
    const steamTex = createSteamWispTexture();
    disposables.push(coasterTex, cremaTex, sealTex, steamTex);

    // Composite grounded vignette group (seated flush at y = 0)
    const vignette = new THREE.Group();
    scene.add(vignette);

    // 1. Coaster disk (base y = 0, top y = 0.05)
    const coasterGeo = new THREE.CylinderGeometry(1.08, 1.12, 0.05, 42);
    const coasterMat = new THREE.MeshStandardMaterial({
      map: coasterTex,
      roughness: 0.86,
      metalness: 0.04,
    });
    const coaster = new THREE.Mesh(coasterGeo, coasterMat);
    coaster.position.y = 0.025;
    coaster.receiveShadow = true;
    vignette.add(coaster);
    disposables.push(coasterGeo, coasterMat);

    // 2. Glazed porcelain saucer (Lathe profile seated on coaster y = 0.05)
    const porcelainMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffdf7,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.25,
      metalness: 0.88,
    });
    disposables.push(porcelainMat, goldTrimMat);

    const saucerPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.42, 0.0),
      new THREE.Vector2(0.72, 0.08),
      new THREE.Vector2(0.84, 0.16),
      new THREE.Vector2(0.82, 0.185),
      new THREE.Vector2(0.42, 0.055),
      new THREE.Vector2(0.0, 0.055),
    ];
    const saucerGeo = new THREE.LatheGeometry(saucerPts, 40);
    const saucer = new THREE.Mesh(saucerGeo, porcelainMat);
    saucer.position.set(-0.08, 0.05, 0.04);
    saucer.castShadow = true;
    saucer.receiveShadow = true;
    vignette.add(saucer);
    disposables.push(saucerGeo);

    // 3. Espresso cup group seated in saucer well
    const cupGroup = new THREE.Group();
    cupGroup.position.set(-0.08, 0.105, 0.04);
    vignette.add(cupGroup);

    const cupPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.28, 0.0),
      new THREE.Vector2(0.38, 0.22),
      new THREE.Vector2(0.44, 0.62),
      new THREE.Vector2(0.415, 0.63),
      new THREE.Vector2(0.35, 0.24),
      new THREE.Vector2(0.24, 0.06),
      new THREE.Vector2(0.0, 0.06),
    ];
    const cupGeo = new THREE.LatheGeometry(cupPts, 40);
    const cupBody = new THREE.Mesh(cupGeo, porcelainMat);
    cupBody.castShadow = true;
    cupBody.receiveShadow = true;
    cupGroup.add(cupBody);
    disposables.push(cupGeo);

    const rimRingGeo = new THREE.TorusGeometry(0.428, 0.015, 12, 42);
    const rimRing = new THREE.Mesh(rimRingGeo, goldTrimMat);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.622;
    cupGroup.add(rimRing);
    disposables.push(rimRingGeo);

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.4, 0.5, 0),
      new THREE.Vector3(0.61, 0.48, 0),
      new THREE.Vector3(0.58, 0.24, 0),
      new THREE.Vector3(0.34, 0.19, 0),
    ]);
    const handleGeo = new THREE.TubeGeometry(handleCurve, 24, 0.036, 12, false);
    const handle = new THREE.Mesh(handleGeo, porcelainMat);
    handle.castShadow = true;
    cupGroup.add(handle);
    disposables.push(handleGeo);

    const cremaGeo = new THREE.CircleGeometry(0.385, 36);
    const cremaMat = new THREE.MeshStandardMaterial({
      map: cremaTex,
      roughness: 0.34,
      metalness: 0.05,
    });
    const crema = new THREE.Mesh(cremaGeo, cremaMat);
    crema.rotation.x = -Math.PI / 2;
    crema.position.y = 0.54;
    cupGroup.add(crema);
    disposables.push(cremaGeo, cremaMat);

    // 4. Turned walnut + brass "27" wax seal stamp resting beside saucer
    const stampGroup = new THREE.Group();
    stampGroup.position.set(0.68, 0.05, 0.42);
    stampGroup.rotation.y = -0.35;
    vignette.add(stampGroup);

    const sealBaseGeo = new THREE.CylinderGeometry(0.22, 0.24, 0.08, 32);
    const sealBase = new THREE.Mesh(sealBaseGeo, goldTrimMat);
    sealBase.position.y = 0.04;
    sealBase.castShadow = true;
    stampGroup.add(sealBase);
    disposables.push(sealBaseGeo);

    const sealCapGeo = new THREE.CircleGeometry(0.21, 32);
    const sealCapMat = new THREE.MeshStandardMaterial({
      map: sealTex,
      roughness: 0.32,
      metalness: 0.78,
    });
    const sealCap = new THREE.Mesh(sealCapGeo, sealCapMat);
    sealCap.rotation.x = -Math.PI / 2;
    sealCap.position.y = 0.082;
    stampGroup.add(sealCap);
    disposables.push(sealCapGeo, sealCapMat);

    const handleWoodPts = [
      new THREE.Vector2(0.0, 0.08),
      new THREE.Vector2(0.09, 0.08),
      new THREE.Vector2(0.07, 0.24),
      new THREE.Vector2(0.125, 0.42),
      new THREE.Vector2(0.09, 0.54),
      new THREE.Vector2(0.0, 0.56),
    ];
    const woodGeo = new THREE.LatheGeometry(handleWoodPts, 24);
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      roughness: 0.48,
      metalness: 0.06,
    });
    const woodGrip = new THREE.Mesh(woodGeo, woodMat);
    woodGrip.castShadow = true;
    stampGroup.add(woodGrip);
    disposables.push(woodGeo, woodMat);

    // 5. Rising espresso steam wisps
    const steamWisps: Array<{
      sprite: THREE.Sprite;
      phase: number;
      speed: number;
      radius: number;
    }> = [];
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.SpriteMaterial({
        map: steamTex,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      });
      disposables.push(mat);
      const sprite = new THREE.Sprite(mat);
      cupGroup.add(sprite);
      steamWisps.push({
        sprite,
        phase: i / 6,
        speed: 0.32 + (i % 3) * 0.07,
        radius: 0.08 + (i % 2) * 0.05,
      });
    }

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

    let isVisibleInViewport = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisibleInViewport = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(container);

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

    const scheduleNext = (drawMs: number) => {
      if (disposed) return;
      if (softwareGl) {
        const delay = Math.max(24, Math.min(85, Math.round(drawMs * 1.5)));
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(tick);
        }, delay);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      if (
        document.visibilityState === 'hidden' ||
        !isVisibleInViewport ||
        contextLost
      ) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(tick);
        }, 250);
        prevTime = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      if (!reducedMotion) {
        elapsed += dt;
      }

      const tStart = performance.now();

      clickPulseRef.current = Math.max(0, clickPulseRef.current - dt * 2.4);
      const bounceY = Math.sin(clickPulseRef.current * Math.PI) * 0.09;

      const targetRotY = hoveredRef.current
        ? pointerTiltRef.current.x * 0.42
        : Math.sin(elapsed * 0.45) * 0.14;
      const targetRotX = hoveredRef.current
        ? pointerTiltRef.current.y * 0.18
        : 0;

      vignette.rotation.y = THREE.MathUtils.damp(vignette.rotation.y, targetRotY, 6, dt);
      vignette.rotation.x = THREE.MathUtils.damp(vignette.rotation.x, targetRotX, 6, dt);
      vignette.position.y = bounceY;

      const stampLift = hoveredRef.current ? 0.045 : 0;
      stampGroup.position.y = THREE.MathUtils.damp(
        stampGroup.position.y,
        0.05 + stampLift,
        8,
        dt
      );

      for (let i = 0; i < steamWisps.length; i++) {
        const wisp = steamWisps[i];
        const t = (elapsed * wisp.speed + wisp.phase) % 1;
        wisp.sprite.position.set(
          Math.sin(t * Math.PI * 2 + i) * wisp.radius,
          0.62 + t * 0.85,
          Math.cos(t * Math.PI * 2 + i) * (wisp.radius * 0.7)
        );
        const s = 0.24 + t * 0.36;
        wisp.sprite.scale.set(s, s, 1);
        const mat = wisp.sprite.material as THREE.SpriteMaterial;
        mat.opacity = Math.sin(t * Math.PI) * (hoveredRef.current ? 0.5 : 0.34);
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
      io.disconnect();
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
  }, []);

  if (fallbackActive) {
    return (
      <button
        type="button"
        data-coffee-stain-spot="desk-ring"
        onClick={onSelectSpot}
        aria-label="Click coffee stain to reveal hidden handwritten note"
        title="Tap the coffee cup stain"
        className="w-[150px] h-[150px] rounded-full bg-transparent cursor-pointer transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-[#facc15]"
        style={{
          border: '7px solid rgba(250, 204, 21, 0.28)',
          boxShadow: '0 0 24px rgba(250, 204, 21, 0.14)',
        }}
      />
    );
  }

  return (
    <button
      type="button"
      data-coffee-stain-spot="desk-ring"
      onClick={() => {
        clickPulseRef.current = 1;
        onSelectSpot?.();
      }}
      onPointerEnter={() => {
        hoveredRef.current = true;
      }}
      onPointerLeave={() => {
        hoveredRef.current = false;
        pointerTiltRef.current = { x: 0, y: 0 };
      }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerTiltRef.current.x =
          ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        pointerTiltRef.current.y =
          ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      }}
      aria-label="Tap 3D espresso cup and brass 27 seal to reveal hidden café note"
      title="Tap the espresso cup"
      className="group relative w-[188px] h-[188px] sm:w-[208px] sm:h-[208px] p-0 border-0 bg-transparent cursor-pointer focus-visible:outline-2 focus-visible:outline-[#facc15]"
    >
      <div
        ref={containerRef}
        className="w-full h-full pointer-events-none"
      />
      <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#0a0a0a]/90 border border-[#facc15]/55 px-2 py-0.5 font-type text-[8.5px] uppercase tracking-[0.14em] text-[#fef08a] opacity-85 group-hover:opacity-100 transition-opacity">
        Table 27 · Tap Cup
      </span>
    </button>
  );
}
