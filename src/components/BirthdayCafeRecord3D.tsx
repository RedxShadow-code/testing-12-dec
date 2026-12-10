import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface BirthdayCafeRecord3DProps {
  playing: boolean;
  trackTitle?: string;
  onTogglePlay: () => void;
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

function createWoodTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5c3317';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(30,15,5,0.2)' : 'rgba(255,215,170,0.06)';
      ctx.fillRect(0, y, size, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createVinylTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, size, size);

    for (let r = 46; r < 124; r += 4) {
      ctx.strokeStyle = r % 12 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(128, 128, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crimson & gold center record label
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(128, 128, 42, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(128, 128, 36, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fef9c3';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TABLE 27', 128, 118);
    ctx.font = 'bold 11px monospace';
    ctx.fillText('CAFE LP', 128, 140);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function BirthdayCafeRecord3D({
  playing,
  trackTitle,
  onTogglePlay,
}: BirthdayCafeRecord3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playingRef = useRef(playing);
  playingRef.current = playing;

  const manualYawRef = useRef(0.28);
  const spinVelRef = useRef(0);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    lastX: number;
    moved: boolean;
  }>({ active: false, startX: 0, lastX: 0, moved: false });

  const [fallbackActive, setFallbackActive] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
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
    renderer.toneMappingExposure = 1.08;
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
    const camera = new THREE.PerspectiveCamera(34, 1.45, 0.1, 40);
    camera.position.set(0, 2.55, 4.15);
    camera.lookAt(0, 0.35, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [envRT];

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x261d16, 0.78);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5dc, 1.5);
    keyLight.position.set(2.8, 4.6, 3.2);
    if (!softwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.camera.left = -2.4;
      keyLight.shadow.camera.right = 2.4;
      keyLight.shadow.camera.top = 2.4;
      keyLight.shadow.camera.bottom = -2.4;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfacc15, 0.7);
    rimLight.position.set(-3, 2.2, -2.5);
    scene.add(rimLight);

    const woodTex = createWoodTexture();
    const vinylTex = createVinylTexture(renderer.capabilities.getMaxAnisotropy());
    disposables.push(woodTex, vinylTex);

    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.62,
      metalness: 0.08,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.22,
      metalness: 0.9,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.42,
      metalness: 0.65,
    });
    const vinylMat = new THREE.MeshPhysicalMaterial({
      map: vinylTex,
      roughness: 0.26,
      metalness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
    });
    const ceramicMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffefa,
      roughness: 0.2,
      metalness: 0.04,
      clearcoat: 0.9,
    });
    const coffeeMat = new THREE.MeshStandardMaterial({
      color: 0x5c2c12,
      roughness: 0.35,
      metalness: 0.05,
    });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 0.2,
    });
    disposables.push(
      woodMat,
      brassMat,
      darkMetalMat,
      vinylMat,
      ceramicMat,
      coffeeMat,
      ledMat
    );

    const root = new THREE.Group();
    scene.add(root);

    // 1. Walnut Turntable Plinth grounded at y = 0
    const plinthGeo = new THREE.BoxGeometry(2.35, 0.28, 1.72);
    const plinth = new THREE.Mesh(plinthGeo, woodMat);
    plinth.position.set(-0.2, 0.14, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    root.add(plinth);

    const topPlateGeo = new THREE.BoxGeometry(2.22, 0.04, 1.58);
    const topPlate = new THREE.Mesh(topPlateGeo, darkMetalMat);
    topPlate.position.set(-0.2, 0.29, 0);
    topPlate.receiveShadow = true;
    root.add(topPlate);
    disposables.push(plinthGeo, topPlateGeo);

    // 2. Brass Feet + Dial Knobs + Power LED
    const footGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.05, 16);
    [
      [-1.24, -0.74],
      [0.84, -0.74],
      [-1.24, 0.74],
      [0.84, 0.74],
    ].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(footGeo, brassMat);
      foot.position.set(fx, 0.025, fz);
      root.add(foot);
    });

    const knobGeo = new THREE.CylinderGeometry(0.07, 0.075, 0.07, 18);
    const knob = new THREE.Mesh(knobGeo, brassMat);
    knob.position.set(0.7, 0.34, 0.56);
    root.add(knob);

    const ledGeo = new THREE.SphereGeometry(0.028, 10, 10);
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(0.52, 0.32, 0.62);
    root.add(led);
    disposables.push(footGeo, knobGeo, ledGeo);

    // 3. Spinning Platter + Vinyl LP + Brass Spindle
    const discGroup = new THREE.Group();
    discGroup.position.set(-0.36, 0.32, 0);
    root.add(discGroup);

    const platterGeo = new THREE.CylinderGeometry(0.68, 0.7, 0.05, 36);
    const platter = new THREE.Mesh(platterGeo, darkMetalMat);
    platter.position.y = 0.025;
    discGroup.add(platter);

    const vinylGeo = new THREE.CylinderGeometry(0.64, 0.64, 0.02, 42);
    const vinyl = new THREE.Mesh(vinylGeo, vinylMat);
    vinyl.position.y = 0.06;
    vinyl.castShadow = true;
    discGroup.add(vinyl);

    const spindleGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.08, 12);
    const spindle = new THREE.Mesh(spindleGeo, brassMat);
    spindle.position.y = 0.09;
    discGroup.add(spindle);
    disposables.push(platterGeo, vinylGeo, spindleGeo);

    // 4. Articulated Brass Tonearm Pivoted on Right Rear Corner
    const armPivot = new THREE.Group();
    armPivot.position.set(0.62, 0.36, -0.46);
    root.add(armPivot);

    const armBaseGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.08, 20);
    const armBase = new THREE.Mesh(armBaseGeo, brassMat);
    armPivot.add(armBase);

    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.08, 0),
      new THREE.Vector3(-0.08, 0.1, 0.42),
      new THREE.Vector3(-0.24, 0.07, 0.78),
    ]);
    const armTubeGeo = new THREE.TubeGeometry(armCurve, 20, 0.02, 10, false);
    const armTube = new THREE.Mesh(armTubeGeo, brassMat);
    armTube.castShadow = true;
    armPivot.add(armTube);

    const headShellGeo = new THREE.BoxGeometry(0.08, 0.04, 0.13);
    const headShell = new THREE.Mesh(headShellGeo, darkMetalMat);
    headShell.position.set(-0.25, 0.06, 0.84);
    headShell.rotation.y = -0.35;
    armPivot.add(headShell);
    disposables.push(armBaseGeo, armTubeGeo, headShellGeo);

    // 5. Companion Ceramic Espresso Saucer & Cup next to Turntable
    const saucerGeo = new THREE.CylinderGeometry(0.32, 0.22, 0.04, 28);
    const saucer = new THREE.Mesh(saucerGeo, ceramicMat);
    saucer.position.set(1.36, 0.02, 0.24);
    saucer.receiveShadow = true;
    root.add(saucer);

    const cupGeo = new THREE.CylinderGeometry(0.19, 0.14, 0.24, 24);
    const cup = new THREE.Mesh(cupGeo, ceramicMat);
    cup.position.set(1.36, 0.16, 0.24);
    cup.castShadow = true;
    root.add(cup);

    const espressoGeo = new THREE.CircleGeometry(0.165, 22);
    espressoGeo.rotateX(-Math.PI / 2);
    const espresso = new THREE.Mesh(espressoGeo, coffeeMat);
    espresso.position.set(1.36, 0.265, 0.24);
    root.add(espresso);

    const handleGeo = new THREE.TorusGeometry(0.07, 0.022, 10, 18, Math.PI);
    const handle = new THREE.Mesh(handleGeo, ceramicMat);
    handle.position.set(1.54, 0.17, 0.24);
    handle.rotation.z = -Math.PI / 2;
    root.add(handle);
    disposables.push(saucerGeo, cupGeo, espressoGeo, handleGeo);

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

    let inViewport = true;
    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    let contextLost = false;
    const onLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onRestored = () => {
      contextLost = false;
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let prevNow = performance.now();
    let armSwing = playingRef.current ? 1 : 0;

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
        !inViewport ||
        contextLost
      ) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(tick);
        }, 250);
        prevNow = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;
      const tStart = performance.now();

      if (!dragRef.current.active) {
        manualYawRef.current += spinVelRef.current * dt;
        spinVelRef.current = THREE.MathUtils.damp(spinVelRef.current, 0, 5, dt);
      }
      root.rotation.y = THREE.MathUtils.damp(
        root.rotation.y,
        manualYawRef.current,
        10,
        dt
      );

      const isPlaying = playingRef.current;
      armSwing = THREE.MathUtils.damp(armSwing, isPlaying ? 1 : 0, 6.5, dt);
      armPivot.rotation.y = -armSwing * 0.44;
      armPivot.rotation.x = armSwing * 0.04;
      ledMat.emissive.setHex(isPlaying ? 0xfacc15 : 0x52525b);
      ledMat.emissiveIntensity = isPlaying ? 2.4 : 0.4;

      if (isPlaying && !reducedMotion) {
        discGroup.rotation.y -= dt * 2.2;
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
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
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
    return null;
  }

  return (
    <div className="w-full max-w-md mx-auto flex flex-col items-center">
      <div
        role="button"
        tabIndex={0}
        aria-label={
          playing
            ? `3D Café Turntable playing ${trackTitle || 'track'} — drag to orbit or tap to pause`
            : '3D Café Turntable idle — drag to orbit or tap to spin a track'
        }
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = {
            active: true,
            startX: e.clientX,
            lastX: e.clientX,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          if (Math.abs(e.clientX - dragRef.current.startX) > 6) {
            dragRef.current.moved = true;
          }
          manualYawRef.current += dx * 0.014;
          spinVelRef.current = dx * 0.14;
          dragRef.current.lastX = e.clientX;
        }}
        onPointerUp={() => {
          const wasTap = !dragRef.current.moved;
          dragRef.current.active = false;
          if (wasTap) {
            onTogglePlay();
          }
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onTogglePlay();
          }
        }}
        style={{ touchAction: 'none' }}
        className="w-[275px] h-[185px] sm:w-[340px] sm:h-[220px] cursor-grab active:cursor-grabbing select-none focus-visible:outline-2 focus-visible:outline-[#dc2626]"
      >
        <div ref={mountRef} className="w-full h-full pointer-events-none" />
      </div>
      <span className="font-type text-[10px] uppercase tracking-[0.16em] text-[#525252] dark:text-[#d4d4d4]">
        {playing && trackTitle
          ? `♪ Spinning: ${trackTitle} · Tap turntable to pause`
          : '3D Café Turntable · Drag to orbit or tap to play a track'}
      </span>
    </div>
  );
}
