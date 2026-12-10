import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { InhalerSvg } from './PaperMotifs';

interface FoodieInhaler3DProps {
  shaking: boolean;
  onTriggerPuff: () => void;
  targetRef?: React.RefObject<HTMLElement | null>;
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

function createCanisterLabelTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, size, 0);
    g.addColorStop(0, '#d4d4d8');
    g.addColorStop(0.5, '#f4f4f5');
    g.addColorStop(1, '#a1a1aa');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 74, size, 108);

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SNACK PUFF #27', 128, 118);
    ctx.fillStyle = '#fffefa';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('PRESSED TO ORDER', 128, 152);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function FoodieInhaler3D({
  shaking,
  onTriggerPuff,
  targetRef,
}: FoodieInhaler3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const shakingRef = useRef(shaking);
  shakingRef.current = shaking;
  const pressImpulseRef = useRef(0);
  const aimTimerRef = useRef(0);
  const desiredAimYawRef = useRef(0);
  const desiredAimTiltRef = useRef(-0.08);
  const targetRefLive = useRef(targetRef);
  targetRefLive.current = targetRef;

  // Trigger piston depression & aim mouthpiece directly toward the current tray view whenever triggered
  useEffect(() => {
    if (shaking) {
      pressImpulseRef.current = 1;
      aimTimerRef.current = 1.55;

      const srcEl = mountRef.current;
      const dstEl = targetRefLive.current?.current;
      if (srcEl && dstEl) {
        const s = srcEl.getBoundingClientRect();
        const d = dstEl.getBoundingClientRect();
        const dx = d.left + d.width * 0.32 - (s.left + s.width * 0.55);
        const dy = d.top + d.height * 0.45 - (s.top + s.height * 0.55);
        if (dx > 50) {
          // Side-by-side desktop tray on the right: point mouthpiece (+X) right into tray center
          desiredAimYawRef.current = Math.max(-0.22, Math.min(0.22, -dy * 0.0006));
          desiredAimTiltRef.current = Math.max(-0.34, Math.min(0.2, -dy / Math.max(240, dx) * 0.55));
        } else {
          // Mobile vertical stack: tray sits below inhaler — turn slightly toward camera-right & dip nozzle
          desiredAimYawRef.current = -0.35;
          desiredAimTiltRef.current = dy > 30 ? -0.34 : -0.1;
        }
      } else {
        desiredAimYawRef.current = 0;
        desiredAimTiltRef.current = -0.08;
      }
    }
  }, [shaking]);

  const manualYawRef = useRef(-0.42);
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
    const camera = new THREE.PerspectiveCamera(34, 1.15, 0.1, 40);
    camera.position.set(0, 1.85, 4.35);
    camera.lookAt(0.1, 0.86, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [envRT];

    const hemi = new THREE.HemisphereLight(0xfef9c3, 0x450a0a, 0.82);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
    keyLight.position.set(2.8, 4.5, 3.2);
    if (!softwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.camera.left = -2;
      keyLight.shadow.camera.right = 2;
      keyLight.shadow.camera.top = 2;
      keyLight.shadow.camera.bottom = -2;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfde047, 0.72);
    rimLight.position.set(-3, 2.2, -2.6);
    scene.add(rimLight);

    const canisterTex = createCanisterLabelTexture();
    disposables.push(canisterTex);

    const bootMat = new THREE.MeshPhysicalMaterial({
      color: 0x2dd4bf,
      roughness: 0.28,
      metalness: 0.05,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18,
    });
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.3,
      metalness: 0.68,
    });
    const canisterMat = new THREE.MeshStandardMaterial({
      map: canisterTex,
      roughness: 0.2,
      metalness: 0.88,
    });
    const darkNozzleMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.78,
      metalness: 0.1,
    });
    const trayMat = new THREE.MeshStandardMaterial({
      color: 0xfffefa,
      roughness: 0.8,
      metalness: 0.04,
    });
    disposables.push(
      bootMat,
      collarMat,
      canisterMat,
      darkNozzleMat,
      trayMat
    );

    const root = new THREE.Group();
    scene.add(root);

    // Display disc grounded at y = 0
    const discGeo = new THREE.CylinderGeometry(1.15, 1.2, 0.05, 40);
    const disc = new THREE.Mesh(discGeo, trayMat);
    disc.position.y = 0.025;
    disc.receiveShadow = true;
    root.add(disc);
    disposables.push(discGeo);

    // Tilted Inhaler Assembly
    const inhalerGroup = new THREE.Group();
    inhalerGroup.position.set(-0.15, 0.05, 0);
    root.add(inhalerGroup);

    // 1. Vertical Mint-Teal Boot Stem
    const bootGeo = new THREE.CylinderGeometry(0.32, 0.34, 1.24, 28);
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(-0.18, 0.66, 0);
    boot.rotation.z = 0.08;
    boot.castShadow = true;
    boot.receiveShadow = true;
    inhalerGroup.add(boot);

    // Rounded Boot Base Knee
    const kneeGeo = new THREE.SphereGeometry(0.34, 24, 18);
    const knee = new THREE.Mesh(kneeGeo, bootMat);
    knee.position.set(-0.12, 0.32, 0);
    knee.castShadow = true;
    inhalerGroup.add(knee);

    // 2. Horizontal Mouthpiece Barrel + Gold Collar + Dark Interior Bore
    const barrelGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.78, 24);
    barrelGeo.rotateZ(-Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, bootMat);
    barrel.position.set(0.28, 0.34, 0);
    barrel.castShadow = true;
    inhalerGroup.add(barrel);

    const lipCollarGeo = new THREE.TorusGeometry(0.24, 0.036, 12, 28);
    lipCollarGeo.rotateY(Math.PI / 2);
    const lipCollar = new THREE.Mesh(lipCollarGeo, collarMat);
    lipCollar.position.set(0.66, 0.34, 0);
    inhalerGroup.add(lipCollar);

    const boreGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.14, 20);
    boreGeo.rotateZ(-Math.PI / 2);
    const bore = new THREE.Mesh(boreGeo, darkNozzleMat);
    bore.position.set(0.62, 0.34, 0);
    inhalerGroup.add(bore);

    // Top Gold Rim Collar around canister opening
    const topRimGeo = new THREE.TorusGeometry(0.315, 0.035, 12, 28);
    topRimGeo.rotateX(Math.PI / 2);
    const topRim = new THREE.Mesh(topRimGeo, collarMat);
    topRim.position.set(-0.23, 1.26, 0);
    topRim.rotation.z = 0.08;
    inhalerGroup.add(topRim);

    disposables.push(
      bootGeo,
      kneeGeo,
      barrelGeo,
      lipCollarGeo,
      boreGeo,
      topRimGeo
    );

    // 3. Spring-Loaded Brushed Aluminum Canister
    const canisterGroup = new THREE.Group();
    canisterGroup.position.set(-0.24, 1.44, 0);
    canisterGroup.rotation.z = 0.08;
    inhalerGroup.add(canisterGroup);

    const canGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.84, 28);
    const canMesh = new THREE.Mesh(canGeo, canisterMat);
    canMesh.castShadow = true;
    canisterGroup.add(canMesh);

    const capDomeGeo = new THREE.SphereGeometry(0.26, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    capDomeGeo.scale(1, 0.35, 1);
    const capDome = new THREE.Mesh(capDomeGeo, collarMat);
    capDome.position.y = 0.41;
    canisterGroup.add(capDome);
    disposables.push(canGeo, capDomeGeo);

    // 4. Instanced 3D Puff Mist Cloud Burst directed straight out mouthpiece (+X toward food tray)
    const puffCount = softwareGl ? 14 : 24;
    const puffGeo = new THREE.SphereGeometry(0.095, 10, 8);
    const puffMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const puffs = new THREE.InstancedMesh(puffGeo, puffMat, puffCount);
    const puffMeta = Array.from({ length: puffCount }, (_, idx) => ({
      phase: idx / puffCount,
      spreadY: ((idx % 5) - 2) * 0.085,
      spreadZ: (((idx * 3) % 5) - 2) * 0.08,
    }));
    puffs.frustumCulled = false;
    inhalerGroup.add(puffs);
    disposables.push(puffGeo, puffMat);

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
    let elapsed = 0;
    let pressDepth = 0;
    let cloudAge = 10;
    const dummy = new THREE.Object3D();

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
      if (!reducedMotion) {
        elapsed += dt;
      }

      const tStart = performance.now();

      if (aimTimerRef.current > 0) {
        aimTimerRef.current = Math.max(0, aimTimerRef.current - dt);
      }

      if (!dragRef.current.active) {
        if (aimTimerRef.current > 0) {
          // Wrap current yaw to [-PI, PI] and snap cleanly along shortest arc toward target tray aim
          const wrapped = Math.atan2(
            Math.sin(manualYawRef.current - desiredAimYawRef.current),
            Math.cos(manualYawRef.current - desiredAimYawRef.current)
          );
          const remaining = THREE.MathUtils.damp(wrapped, 0, 16, dt);
          manualYawRef.current = desiredAimYawRef.current + remaining;
          spinVelRef.current = 0;
        } else {
          manualYawRef.current += 0.2 * dt + spinVelRef.current * dt;
          spinVelRef.current = THREE.MathUtils.damp(spinVelRef.current, 0, 5, dt);
        }
      }
      root.rotation.y = THREE.MathUtils.damp(
        root.rotation.y,
        manualYawRef.current,
        aimTimerRef.current > 0 ? 18 : 10,
        dt
      );

      if (pressImpulseRef.current > 0.1) {
        pressImpulseRef.current = 0;
        cloudAge = 0;
        pressDepth = 1;
      }
      pressDepth = THREE.MathUtils.damp(pressDepth, 0, 7.5, dt);
      canisterGroup.position.y = 1.44 - pressDepth * 0.26;
      // Directional aim tilt & slight recoil along nozzle axis toward the tray
      const aimPitchTarget =
        aimTimerRef.current > 0 ? desiredAimTiltRef.current : 0;
      inhalerGroup.position.x = -0.15 - pressDepth * 0.12;
      inhalerGroup.rotation.z = THREE.MathUtils.damp(
        inhalerGroup.rotation.z,
        aimPitchTarget - pressDepth * 0.08 + Math.sin(elapsed * 26) * pressDepth * 0.04,
        14,
        dt
      );

      cloudAge += dt;
      const cloudActive = cloudAge < 1.2;
      puffs.visible = cloudActive;
      if (cloudActive) {
        const progress = Math.min(1, cloudAge / 1.2);
        puffMat.opacity = Math.max(0, (1 - progress) * 0.88);
        for (let i = 0; i < puffCount; i++) {
          const m = puffMeta[i];
          const t = Math.min(1, progress + m.phase * 0.24);
          dummy.position.set(
            0.68 + t * 2.15,
            0.34 + t * 0.22 + m.spreadY * t * 1.45,
            m.spreadZ * t * 1.4
          );
          const sc = Math.sin(t * Math.PI) * (0.72 + m.phase * 0.85);
          dummy.scale.setScalar(Math.max(0.01, sc));
          dummy.updateMatrix();
          puffs.setMatrixAt(i, dummy.matrix);
        }
        puffs.instanceMatrix.needsUpdate = true;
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
    return (
      <button
        type="button"
        onClick={onTriggerPuff}
        aria-label="Tap the inhaler to puff out a food picture"
        className="bg-transparent border-0 p-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#facc15] active:scale-95 transition-transform"
      >
        <InhalerSvg
          shaking={shaking}
          className="w-48 h-44 sm:w-56 sm:h-52 md:w-64 md:h-56"
        />
      </button>
    );
  }

  return (
    <div className="flex flex-col items-center">
      <div
        role="button"
        tabIndex={0}
        aria-label="Interactive 3D Foodie Snack Puff Inhaler — drag to orbit or tap to puff out a favorite treat"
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
          manualYawRef.current += dx * 0.015;
          spinVelRef.current = dx * 0.14;
          dragRef.current.lastX = e.clientX;
        }}
        onPointerUp={() => {
          const wasTap = !dragRef.current.moved;
          dragRef.current.active = false;
          if (wasTap) {
            onTriggerPuff();
          }
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onTriggerPuff();
          }
        }}
        style={{ touchAction: 'none' }}
        className="w-[235px] h-[220px] sm:w-[270px] sm:h-[245px] cursor-grab active:cursor-grabbing select-none focus-visible:outline-2 focus-visible:outline-[#facc15]"
      >
        <div ref={mountRef} className="w-full h-full pointer-events-none" />
      </div>
      <span className="font-type text-[9.5px] uppercase tracking-[0.16em] text-[#fef08a]/85 mt-1">
        Drag to inspect 3D dispenser · Tap canister to puff a bite
      </span>
    </div>
  );
}
