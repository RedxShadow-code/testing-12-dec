import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../lib/sound';
import { ScalesOfJusticeSvg } from './PaperMotifs';

interface LawyerGavelScales3DProps {
  onGavelStrike?: () => void;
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

export function LawyerGavelScales3D({ onGavelStrike }: LawyerGavelScales3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onStrikeRef = useRef(onGavelStrike);
  onStrikeRef.current = onGavelStrike;

  const [fallbackActive, setFallbackActive] = useState(false);
  const [strikes, setStrikes] = useState(0);

  const manualYawRef = useRef(0.18);
  const spinVelRef = useRef(0);
  const gavelImpulseRef = useRef(0);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    lastX: number;
    moved: boolean;
  }>({ active: false, startX: 0, lastX: 0, moved: false });

  const strikeGavel = () => {
    soundEngine.playPaperTap();
    window.setTimeout(() => soundEngine.playCatchNote(2), 55);
    gavelImpulseRef.current = 1;
    setStrikes((s) => s + 1);
    onStrikeRef.current?.();
  };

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
    renderer.toneMappingExposure = 1.1;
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
    const camera = new THREE.PerspectiveCamera(34, 1.45, 0.1, 35);
    camera.position.set(0, 1.55, 4.35);
    camera.lookAt(0, 0.72, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [envRT];

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x261d16, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5dc, 1.55);
    keyLight.position.set(2.5, 4.8, 3.2);
    if (!softwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfacc15, 0.85);
    rimLight.position.set(-2.8, 2.2, -2.5);
    scene.add(rimLight);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.22,
      metalness: 0.92,
    });
    const mahoganyMat = new THREE.MeshStandardMaterial({
      color: 0x5c2414,
      roughness: 0.42,
      metalness: 0.12,
    });
    const crimsonVelvetMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.82,
      metalness: 0.04,
    });
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
    });
    disposables.push(brassMat, mahoganyMat, crimsonVelvetMat, sparkMat);

    const root = new THREE.Group();
    scene.add(root);

    // 1. Sculpted Turned Brass & Mahogany Plinth Base at y = 0
    const plinthGeo = new THREE.CylinderGeometry(1.18, 1.32, 0.14, 36);
    const plinth = new THREE.Mesh(plinthGeo, mahoganyMat);
    plinth.position.set(-0.22, 0.07, 0);
    plinth.receiveShadow = true;
    root.add(plinth);

    const velvetPadGeo = new THREE.CylinderGeometry(1.06, 1.08, 0.03, 32);
    const velvetPad = new THREE.Mesh(velvetPadGeo, crimsonVelvetMat);
    velvetPad.position.set(-0.22, 0.15, 0);
    root.add(velvetPad);

    // 2. Turned Brass Scales Pillar (LatheGeometry)
    const lathePts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.28, 0.08),
      new THREE.Vector2(0.14, 0.16),
      new THREE.Vector2(0.08, 0.45),
      new THREE.Vector2(0.11, 0.65),
      new THREE.Vector2(0.065, 1.15),
      new THREE.Vector2(0.095, 1.32),
      new THREE.Vector2(0.01, 1.46),
    ];
    const pillarGeo = new THREE.LatheGeometry(lathePts, 28);
    const pillar = new THREE.Mesh(pillarGeo, brassMat);
    pillar.position.set(-0.22, 0.16, 0);
    pillar.castShadow = true;
    root.add(pillar);

    // 3. Articulated Scales Balance Beam + Twin Brass Pans
    const beamPivot = new THREE.Group();
    beamPivot.position.set(-0.22, 1.44, 0);
    root.add(beamPivot);

    const beamGeo = new THREE.CylinderGeometry(0.028, 0.028, 1.56, 14);
    beamGeo.rotateZ(Math.PI / 2);
    const beamMesh = new THREE.Mesh(beamGeo, brassMat);
    beamPivot.add(beamMesh);

    const finialTipGeo = new THREE.SphereGeometry(0.055, 14, 14);
    const leftTip = new THREE.Mesh(finialTipGeo, brassMat);
    leftTip.position.set(-0.78, 0, 0);
    beamPivot.add(leftTip);
    const rightTip = new THREE.Mesh(finialTipGeo, brassMat);
    rightTip.position.set(0.78, 0, 0);
    beamPivot.add(rightTip);

    const chainGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.56, 8);
    const panGeo = new THREE.CylinderGeometry(0.25, 0.14, 0.07, 24);

    const buildPan = (xSide: number) => {
      const hanger = new THREE.Group();
      hanger.position.set(xSide, 0, 0);
      beamPivot.add(hanger);

      for (let c = 0; c < 3; c++) {
        const ang = (c / 3) * Math.PI * 2;
        const rod = new THREE.Mesh(chainGeo, brassMat);
        rod.position.set(Math.cos(ang) * 0.08, -0.28, Math.sin(ang) * 0.08);
        rod.rotation.z = Math.cos(ang) * 0.24;
        rod.rotation.x = -Math.sin(ang) * 0.24;
        hanger.add(rod);
      }
      const pan = new THREE.Mesh(panGeo, brassMat);
      pan.position.set(0, -0.56, 0);
      pan.castShadow = true;
      hanger.add(pan);
      return hanger;
    };

    const leftPan = buildPan(-0.74);
    const rightPan = buildPan(0.74);

    disposables.push(
      plinthGeo,
      velvetPadGeo,
      pillarGeo,
      beamGeo,
      finialTipGeo,
      chainGeo,
      panGeo
    );

    // 4. Mahogany Gavel + Sounding Block beside the Scales
    const soundBlockGeo = new THREE.CylinderGeometry(0.26, 0.3, 0.1, 24);
    const soundBlock = new THREE.Mesh(soundBlockGeo, mahoganyMat);
    soundBlock.position.set(0.86, 0.05, 0.38);
    soundBlock.receiveShadow = true;
    root.add(soundBlock);

    const brassBandBlockGeo = new THREE.TorusGeometry(0.265, 0.015, 8, 28);
    brassBandBlockGeo.rotateX(Math.PI / 2);
    const brassBandBlock = new THREE.Mesh(brassBandBlockGeo, brassMat);
    brassBandBlock.position.set(0.86, 0.095, 0.38);
    root.add(brassBandBlock);

    const gavelPivot = new THREE.Group();
    gavelPivot.position.set(1.42, 0.22, 0.38);
    root.add(gavelPivot);

    const handleGeo = new THREE.CylinderGeometry(0.025, 0.032, 0.68, 12);
    handleGeo.rotateZ(Math.PI / 2);
    const handle = new THREE.Mesh(handleGeo, mahoganyMat);
    handle.position.set(-0.34, 0, 0);
    gavelPivot.add(handle);

    const gavelHeadGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.34, 20);
    const gavelHead = new THREE.Mesh(gavelHeadGeo, mahoganyMat);
    gavelHead.position.set(-0.62, 0, 0);
    gavelHead.castShadow = true;
    gavelPivot.add(gavelHead);

    const ferruleGeo = new THREE.CylinderGeometry(0.116, 0.116, 0.04, 20);
    const ferruleTop = new THREE.Mesh(ferruleGeo, brassMat);
    ferruleTop.position.set(-0.62, 0.12, 0);
    gavelPivot.add(ferruleTop);
    const ferruleBot = new THREE.Mesh(ferruleGeo, brassMat);
    ferruleBot.position.set(-0.62, -0.12, 0);
    gavelPivot.add(ferruleBot);

    disposables.push(
      soundBlockGeo,
      brassBandBlockGeo,
      handleGeo,
      gavelHeadGeo,
      ferruleGeo
    );

    // 5. Golden Instanced Spark Burst off Sounding Block on Gavel Strike
    const sparkCount = 16;
    const sparkGeo = new THREE.OctahedronGeometry(0.035, 0);
    const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    root.add(sparks);
    disposables.push(sparkGeo);

    const sparkDummy = new THREE.Object3D();
    for (let i = 0; i < sparkCount; i++) {
      sparkDummy.scale.setScalar(0);
      sparkDummy.updateMatrix();
      sparks.setMatrixAt(i, sparkDummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;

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

    const scheduleNext = (drawMs: number) => {
      if (disposed) return;
      if (softwareGl) {
        const delay = Math.max(24, Math.min(85, Math.round(drawMs * 1.4)));
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(tick);
        }, delay);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      if (document.visibilityState === 'hidden' || !inViewport || contextLost) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(tick);
        }, 250);
        prevNow = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;
      elapsed += dt;
      const tStart = performance.now();

      if (!dragRef.current.active) {
        manualYawRef.current += spinVelRef.current * dt;
        spinVelRef.current = THREE.MathUtils.damp(spinVelRef.current, 0, 5, dt);
      }

      root.rotation.y = THREE.MathUtils.damp(
        root.rotation.y,
        manualYawRef.current,
        9,
        dt
      );

      // Decay gavel strike impulse
      if (gavelImpulseRef.current > 0.001) {
        gavelImpulseRef.current = Math.max(0, gavelImpulseRef.current - dt * 1.45);
      }
      const g = gavelImpulseRef.current;

      // Gavel lifts and slams down cleanly onto sounding block (z rot around right handle pivot)
      const targetGavelAngle =
        g > 0.65
          ? 0.06
          : g > 0.35
            ? -0.22 * Math.sin(((g - 0.35) / 0.3) * Math.PI)
            : -0.42 * (1 - g / 0.35);
      gavelPivot.rotation.z = THREE.MathUtils.damp(
        gavelPivot.rotation.z,
        targetGavelAngle,
        24,
        dt
      );

      // Gentle scale oscillation + jolt when gavel hits
      const scaleTilt =
        (reducedMotion ? 0 : Math.sin(elapsed * 1.65) * 0.09) +
        (g > 0.2 ? Math.sin(elapsed * 22) * 0.14 * g : 0);
      beamPivot.rotation.z = THREE.MathUtils.damp(
        beamPivot.rotation.z,
        scaleTilt,
        10,
        dt
      );
      leftPan.rotation.z = -beamPivot.rotation.z;
      rightPan.rotation.z = -beamPivot.rotation.z;

      // Burst sparks off sounding block right after strike
      const sparkLife = g > 0.12 && g < 0.72 ? (0.72 - g) / 0.6 : 0;
      for (let i = 0; i < sparkCount; i++) {
        if (sparkLife <= 0) {
          sparkDummy.scale.setScalar(0);
        } else {
          const ang = (i / sparkCount) * Math.PI * 2;
          const rad = 0.2 + sparkLife * 0.52;
          sparkDummy.position.set(
            0.86 + Math.cos(ang) * rad,
            0.16 + Math.sin(sparkLife * Math.PI) * 0.42,
            0.38 + Math.sin(ang) * rad
          );
          sparkDummy.rotation.set(elapsed * 3 + i, elapsed * 2, i);
          sparkDummy.scale.setScalar(Math.max(0, 1 - sparkLife) * 1.15);
        }
        sparkDummy.updateMatrix();
        sparks.setMatrixAt(i, sparkDummy.matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;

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
    return <ScalesOfJusticeSvg className="w-16 h-16" />;
  }

  return (
    <div className="flex flex-col items-center">
      <div
        role="button"
        tabIndex={0}
        aria-label="3D Brass Scales of Justice and Judge Gavel — drag to orbit or tap to strike gavel"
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
            strikeGavel();
          }
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            strikeGavel();
          }
        }}
        style={{ touchAction: 'none' }}
        className="w-[240px] h-[165px] sm:w-[290px] sm:h-[195px] cursor-grab active:cursor-grabbing select-none focus-visible:outline-2 focus-visible:outline-[#dc2626]"
      >
        <div ref={mountRef} className="w-full h-full pointer-events-none" />
      </div>
      <span className="font-type text-[10px] uppercase tracking-[0.16em] text-[#737373] dark:text-[#d4d4d4]">
        {strikes > 0
          ? `⚖ Gavel Struck (${strikes}×) · Drag scales to orbit`
          : '3D Scales & Gavel · Tap to strike or drag to orbit'}
      </span>
    </div>
  );
}
