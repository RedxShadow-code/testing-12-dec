import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { inspectAttrs } from '../lib/adminInspect';
import { soundEngine } from '../lib/sound';

interface DeskStationery3DProps {
  inkColor?: string;
}

const PEN_WHISPERS = [
  'Fresh ink on vellum — every letter is waiting for your day.',
  'Gold nib dipped — pass the fountain pen to the Guestbook below.',
  'Handwritten promises dry slowest and last the longest.',
];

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

export function DeskStationery3D({
  inkColor = '#1e1b4b',
}: DeskStationery3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const inkColorRef = useRef(inkColor);
  inkColorRef.current = inkColor;

  const dipImpulseRef = useRef(0);
  const [hovered, setHovered] = useState(false);
  const [whisperIdx, setWhisperIdx] = useState<number | null>(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  const hoverRef = useRef(false);
  hoverRef.current = hovered;

  const tiltTargetRef = useRef({ nx: 0, ny: 0 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    lastX: number;
    moved: boolean;
  }>({ active: false, startX: 0, lastX: 0, moved: false });
  const manualYawRef = useRef(-0.34);

  const handleDip = () => {
    dipImpulseRef.current = 1;
    soundEngine.playFountainPenDip();
    setWhisperIdx((prev) =>
      prev === null ? 0 : (prev + 1) % PEN_WHISPERS.length
    );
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
    renderer.toneMappingExposure = 1.12;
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
    const camera = new THREE.PerspectiveCamera(32, 1.25, 0.1, 40);
    camera.position.set(0.15, 2.25, 4.15);
    camera.lookAt(0, 0.36, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [envRT];

    const hemi = new THREE.HemisphereLight(0xfef9c3, 0x29170a, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.65);
    keyLight.position.set(3.2, 4.8, 3.0);
    if (!softwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.camera.left = -2.2;
      keyLight.shadow.camera.right = 2.2;
      keyLight.shadow.camera.top = 2.2;
      keyLight.shadow.camera.bottom = -2.2;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfde047, 0.8);
    rimLight.position.set(-2.8, 2.2, -2.5);
    scene.add(rimLight);

    // Materials
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x3b1f12,
      roughness: 0.42,
      metalness: 0.08,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.24,
      metalness: 0.88,
    });
    const glassMat = softwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          roughness: 0.14,
          metalness: 0.12,
          transparent: true,
          opacity: 0.42,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xf8fafc,
          roughness: 0.08,
          metalness: 0.02,
          transmission: 0.72,
          thickness: 0.35,
          ior: 1.52,
          clearcoat: 1,
          clearcoatRoughness: 0.08,
        });
    const liquidInkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(inkColorRef.current),
      roughness: 0.16,
      metalness: 0.15,
    });
    const inkRippleMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const penBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x171717,
      roughness: 0.22,
      metalness: 0.15,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });
    const nibMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.16,
      metalness: 0.94,
    });
    const feedMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a0a,
      roughness: 0.72,
      metalness: 0.08,
    });
    disposables.push(
      walnutMat,
      brassMat,
      glassMat,
      liquidInkMat,
      inkRippleMat,
      penBodyMat,
      nibMat,
      feedMat
    );

    const root = new THREE.Group();
    scene.add(root);

    // 1. Mahogany & Brass Desk Tray grounded at y = 0
    const trayGeo = new THREE.BoxGeometry(2.65, 0.09, 1.35);
    const tray = new THREE.Mesh(trayGeo, walnutMat);
    tray.position.y = 0.045;
    tray.receiveShadow = true;
    tray.castShadow = true;
    root.add(tray);

    const trayRimGeo = new THREE.BoxGeometry(2.5, 0.025, 1.2);
    const trayRim = new THREE.Mesh(trayRimGeo, brassMat);
    trayRim.position.y = 0.092;
    trayRim.receiveShadow = true;
    root.add(trayRim);

    // Brass Pen Rest Saddle (right side of tray)
    const restBaseGeo = new THREE.BoxGeometry(0.16, 0.18, 0.42);
    const restLeft = new THREE.Mesh(restBaseGeo, brassMat);
    restLeft.position.set(0.32, 0.18, 0.22);
    restLeft.castShadow = true;
    root.add(restLeft);

    const restRight = new THREE.Mesh(restBaseGeo, brassMat);
    restRight.position.set(0.95, 0.18, 0.22);
    restRight.castShadow = true;
    root.add(restRight);

    disposables.push(trayGeo, trayRimGeo, restBaseGeo);

    // 2. Faceted Crystal Glass Inkwell (left side of tray)
    const inkwellGroup = new THREE.Group();
    inkwellGroup.position.set(-0.62, 0.1, -0.05);
    root.add(inkwellGroup);

    const bottleGeo = new THREE.CylinderGeometry(0.38, 0.46, 0.56, 8);
    const bottle = new THREE.Mesh(bottleGeo, glassMat);
    bottle.position.y = 0.28;
    bottle.castShadow = true;
    bottle.receiveShadow = true;
    inkwellGroup.add(bottle);

    const inkCoreGeo = new THREE.CylinderGeometry(0.31, 0.37, 0.38, 8);
    const inkCore = new THREE.Mesh(inkCoreGeo, liquidInkMat);
    inkCore.position.y = 0.21;
    inkwellGroup.add(inkCore);

    // Animated ink ripple ring floating atop liquid surface
    const rippleGeo = new THREE.RingGeometry(0.05, 0.22, 24);
    rippleGeo.rotateX(-Math.PI / 2);
    const rippleMesh = new THREE.Mesh(rippleGeo, inkRippleMat);
    rippleMesh.position.y = 0.415;
    inkwellGroup.add(rippleMesh);

    // Brass collar & open hinged lid
    const neckGeo = new THREE.CylinderGeometry(0.22, 0.25, 0.14, 16);
    const neck = new THREE.Mesh(neckGeo, brassMat);
    neck.position.y = 0.61;
    neck.castShadow = true;
    inkwellGroup.add(neck);

    const inkMouthGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.04, 16);
    const inkMouth = new THREE.Mesh(inkMouthGeo, liquidInkMat);
    inkMouth.position.y = 0.67;
    inkwellGroup.add(inkMouth);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(-0.22, 0.68, 0);
    lidPivot.rotation.z = 1.18;
    inkwellGroup.add(lidPivot);

    const lidGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.05, 16);
    const lid = new THREE.Mesh(lidGeo, brassMat);
    lid.position.set(0.22, 0.025, 0);
    lid.castShadow = true;
    lidPivot.add(lid);

    disposables.push(
      bottleGeo,
      inkCoreGeo,
      rippleGeo,
      neckGeo,
      inkMouthGeo,
      lidGeo
    );

    // 3. Ebonite & 18k Gold Fountain Pen with realistic nib
    const penPivot = new THREE.Group();
    // Resting poise above brass saddles on the right
    penPivot.position.set(0.45, 0.34, 0.22);
    root.add(penPivot);

    const penModel = new THREE.Group();
    // Align pen along X axis with nib pointing -X toward the inkwell
    penModel.rotation.z = 0.05;
    penPivot.add(penModel);

    // Barrel
    const barrelGeo = new THREE.CylinderGeometry(0.088, 0.068, 1.32, 24);
    barrelGeo.rotateZ(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, penBodyMat);
    barrel.position.set(0.25, 0, 0);
    barrel.castShadow = true;
    penModel.add(barrel);

    // Tail Blind Cap & Gold Finial
    const tailGeo = new THREE.SphereGeometry(0.068, 16, 12);
    const tail = new THREE.Mesh(tailGeo, brassMat);
    tail.position.set(0.92, 0, 0);
    penModel.add(tail);

    // Center 18k Gold Trim Ring
    const bandGeo = new THREE.CylinderGeometry(0.093, 0.093, 0.075, 24);
    bandGeo.rotateZ(Math.PI / 2);
    const band = new THREE.Mesh(bandGeo, brassMat);
    band.position.set(0.02, 0, 0);
    penModel.add(band);

    // Gold Pocket Clip
    const clipGeo = new THREE.BoxGeometry(0.62, 0.026, 0.036);
    const clip = new THREE.Mesh(clipGeo, brassMat);
    clip.position.set(0.48, 0.095, 0);
    penModel.add(clip);

    // Grip Section
    const gripGeo = new THREE.CylinderGeometry(0.068, 0.084, 0.32, 20);
    gripGeo.rotateZ(Math.PI / 2);
    const grip = new THREE.Mesh(gripGeo, penBodyMat);
    grip.position.set(-0.56, 0, 0);
    grip.castShadow = true;
    penModel.add(grip);

    // Nib Feed
    const feedGeo = new THREE.ConeGeometry(0.042, 0.24, 12);
    feedGeo.rotateZ(Math.PI / 2);
    const feed = new THREE.Mesh(feedGeo, feedMat);
    feed.position.set(-0.82, -0.014, 0);
    penModel.add(feed);

    // 18k Engraved Gold Nib Plate
    const nibShape = new THREE.Shape();
    nibShape.moveTo(0, -0.05);
    nibShape.lineTo(-0.18, -0.056);
    nibShape.lineTo(-0.34, 0);
    nibShape.lineTo(-0.18, 0.056);
    nibShape.lineTo(0, 0.05);
    nibShape.closePath();
    const nibGeo = new THREE.ExtrudeGeometry(nibShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    nibGeo.rotateX(Math.PI / 2);
    const nib = new THREE.Mesh(nibGeo, nibMat);
    nib.position.set(-0.7, 0.018, 0);
    nib.castShadow = true;
    penModel.add(nib);

    disposables.push(
      barrelGeo,
      tailGeo,
      bandGeo,
      clipGeo,
      gripGeo,
      feedGeo,
      nibGeo
    );

    // 4. Golden Calligraphy Ink Sparks on Dip (InstancedMesh)
    const sparkCount = softwareGl ? 8 : 14;
    const sparkGeo = new THREE.SphereGeometry(0.025, 8, 6);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    sparks.frustumCulled = false;
    inkwellGroup.add(sparks);
    const sparkMeta = Array.from({ length: sparkCount }, (_, i) => ({
      ang: (i / sparkCount) * Math.PI * 2,
      speed: 0.45 + (i % 4) * 0.14,
      lift: 0.35 + (i % 3) * 0.25,
    }));
    disposables.push(sparkGeo, sparkMat);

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
    let dipAge = 99;
    let hoverBlend = 0;
    const targetInk = new THREE.Color();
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

      // Sync liquid ink color smoothly with Virtual Inkwell
      targetInk.set(inkColorRef.current || '#1e1b4b');
      liquidInkMat.color.lerp(targetInk, 0.12);

      // Orbit yaw + pointer tilt physics
      if (!dragRef.current.active && !reducedMotion) {
        manualYawRef.current = THREE.MathUtils.damp(
          manualYawRef.current,
          -0.34 + tiltTargetRef.current.nx * 0.24,
          6,
          dt
        );
      }
      root.rotation.y = THREE.MathUtils.damp(
        root.rotation.y,
        manualYawRef.current,
        10,
        dt
      );
      root.rotation.x = THREE.MathUtils.damp(
        root.rotation.x,
        tiltTargetRef.current.ny * 0.14,
        10,
        dt
      );

      // Dip trigger
      if (dipImpulseRef.current > 0.1) {
        dipImpulseRef.current = 0;
        dipAge = 0;
      }
      dipAge += dt;
      const isDipping = dipAge < 1.25;

      // Hover buoyancy + realistic fountain pen tilt
      hoverBlend = THREE.MathUtils.damp(
        hoverBlend,
        hoverRef.current ? 1 : 0,
        9,
        dt
      );

      let penX = 0.45 + hoverBlend * 0.04;
      let penY = 0.34 + hoverBlend * 0.24 + Math.sin(elapsed * 2.4) * 0.015 * hoverBlend;
      let penZ = 0.22 - hoverBlend * 0.04;
      let penRotZ = 0.05 + hoverBlend * 0.18 + tiltTargetRef.current.nx * -0.18;
      let penRotX = tiltTargetRef.current.ny * 0.22;
      let penRotY = tiltTargetRef.current.nx * 0.16;

      if (isDipping) {
        // Phase 0..0.45: lift & move above inkwell; 0.45..0.75: plunge nib in; 0.75..1.25: return
        const p = dipAge / 1.25;
        const arc = Math.sin(p * Math.PI);
        const plunge = Math.max(0, Math.sin(((p - 0.22) / 0.56) * Math.PI));
        penX = THREE.MathUtils.lerp(penX, -0.02, arc);
        penY = 0.34 + arc * 0.92 - plunge * 0.42;
        penZ = THREE.MathUtils.lerp(penZ, -0.05, arc);
        penRotZ = THREE.MathUtils.lerp(penRotZ, 0.92, arc);
        penRotX = THREE.MathUtils.lerp(penRotX, 0.05, arc);
      }

      penPivot.position.x = THREE.MathUtils.damp(penPivot.position.x, penX, 12, dt);
      penPivot.position.y = THREE.MathUtils.damp(penPivot.position.y, penY, 12, dt);
      penPivot.position.z = THREE.MathUtils.damp(penPivot.position.z, penZ, 12, dt);
      penPivot.rotation.z = THREE.MathUtils.damp(penPivot.rotation.z, penRotZ, 12, dt);
      penPivot.rotation.x = THREE.MathUtils.damp(penPivot.rotation.x, penRotX, 12, dt);
      penPivot.rotation.y = THREE.MathUtils.damp(penPivot.rotation.y, penRotY, 12, dt);

      // Inkwell lid rocks slightly when dipped
      const lidKick = isDipping ? Math.sin((dipAge / 1.25) * Math.PI * 2) * 0.1 : 0;
      lidPivot.rotation.z = THREE.MathUtils.damp(
        lidPivot.rotation.z,
        1.18 + hoverBlend * 0.12 + lidKick,
        10,
        dt
      );

      // Ink ripple & calligraphy sparks after nib touches liquid (dipAge ~0.48s)
      const rippleElapsed = dipAge - 0.44;
      const showFx = rippleElapsed > 0 && rippleElapsed < 0.95;
      rippleMesh.visible = showFx;
      sparks.visible = showFx;
      if (showFx) {
        const rp = rippleElapsed / 0.95;
        rippleMesh.scale.setScalar(0.35 + rp * 1.45);
        inkRippleMat.opacity = Math.max(0, (1 - rp) * 0.72);
        sparkMat.opacity = Math.max(0, (1 - rp) * 0.92);
        for (let i = 0; i < sparkCount; i++) {
          const m = sparkMeta[i];
          const r = rp * m.speed * 0.75;
          dummy.position.set(
            Math.cos(m.ang + rp * 2.2) * r,
            0.62 + rp * m.lift + Math.sin(rp * Math.PI) * 0.25,
            Math.sin(m.ang + rp * 2.2) * r
          );
          dummy.scale.setScalar(Math.max(0.01, Math.sin(rp * Math.PI) * 1.1));
          dummy.updateMatrix();
          sparks.setMatrixAt(i, dummy.matrix);
        }
        sparks.instanceMatrix.needsUpdate = true;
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
        onClick={handleDip}
        aria-label="Fountain pen and crystal inkwell — tap to dip nib"
        className="paper-card bg-[#fffefa] border-2 border-[#0a0a0a] px-4 py-3 cursor-pointer flex items-center gap-2.5"
      >
        <span className="text-2xl" aria-hidden="true">
          🖋️
        </span>
        <span className="font-type text-[10px] font-bold uppercase tracking-widest text-[#0a0a0a]">
          Dip Pen in Inkwell
        </span>
      </button>
    );
  }

  return (
    <div
      {...inspectAttrs({
        tab: 'inkwell',
        label: '3D Desk Inkwell & Fountain Pen',
      })}
      className="flex flex-col items-center relative"
    >
      <div
        role="button"
        tabIndex={0}
        aria-label="Interactive 3D Fountain Pen and Crystal Inkwell — hover to tilt, drag to inspect, or tap to dip the gold nib"
        onPointerEnter={() => setHovered(true)}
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
          const rect = e.currentTarget.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
          const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
          tiltTargetRef.current = {
            nx: Math.max(-1, Math.min(1, nx)),
            ny: Math.max(-1, Math.min(1, ny)),
          };

          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          if (Math.abs(e.clientX - dragRef.current.startX) > 6) {
            dragRef.current.moved = true;
          }
          manualYawRef.current += dx * 0.015;
          dragRef.current.lastX = e.clientX;
        }}
        onPointerLeave={() => {
          setHovered(false);
          tiltTargetRef.current = { nx: 0, ny: 0 };
        }}
        onPointerUp={() => {
          const wasTap = !dragRef.current.moved;
          dragRef.current.active = false;
          if (wasTap) {
            handleDip();
          }
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
          setHovered(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleDip();
          }
        }}
        style={{ touchAction: 'none' }}
        className="w-[215px] h-[155px] sm:w-[245px] sm:h-[175px] cursor-grab active:cursor-grabbing select-none focus-visible:outline-2 focus-visible:outline-[#facc15]"
      >
        <div ref={mountRef} className="w-full h-full pointer-events-none" />
      </div>

      <button
        type="button"
        onClick={handleDip}
        className="mt-0.5 bg-[#0a0a0a]/90 text-[#fef08a] border border-[#facc15]/60 px-2.5 py-0.5 font-type text-[9.5px] uppercase tracking-[0.15em] cursor-pointer hover:bg-[#facc15] hover:text-[#0a0a0a] transition-colors"
      >
        🖋️ Tap Pen to Dip Ink
      </button>

      {whisperIdx !== null && (
        <div className="mt-1.5 paper-card bg-[#fef9c3] border border-[#0a0a0a] px-2.5 py-1 max-w-[230px] text-center anim-treat-pop">
          <p className="font-hand font-bold text-base leading-tight text-[#0a0a0a] m-0">
            {PEN_WHISPERS[whisperIdx]}
          </p>
        </div>
      )}
    </div>
  );
}
