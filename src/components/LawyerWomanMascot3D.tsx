import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../lib/sound';
import { LawyerWomanStickerSvg } from './PaperMotifs';

interface LawyerWomanMascot3DProps {
  quotes?: string[];
  compact?: boolean;
  onTapQuote?: (quote: string) => void;
}

const DEFAULT_COUNSEL_QUOTES = [
  'Objection overruled — today is all about celebrating you!',
  'Counsel advises: extra cake, zero deadlines.',
  'Exhibit A: the sharpest advocate in every room.',
  'Court is adjourned for coffee and a midnight drive!',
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

export function LawyerWomanMascot3D({
  quotes = DEFAULT_COUNSEL_QUOTES,
  compact = false,
  onTapQuote,
}: LawyerWomanMascot3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const quotesRef = useRef(quotes);
  quotesRef.current = quotes;
  const onTapQuoteRef = useRef(onTapQuote);
  onTapQuoteRef.current = onTapQuote;

  const [fallbackActive, setFallbackActive] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [activeSpeech, setActiveSpeech] = useState<string | null>(null);

  const yawRef = useRef(-0.22);
  const spinVelRef = useRef(0);
  const cheerImpulseRef = useRef(0);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    lastX: number;
    moved: boolean;
  }>({ active: false, startX: 0, lastX: 0, moved: false });

  const triggerCheer = () => {
    soundEngine.playPaperTap();
    window.setTimeout(() => soundEngine.playCatchNote(4), 45);
    cheerImpulseRef.current = 1;
    const list = quotesRef.current.length > 0 ? quotesRef.current : DEFAULT_COUNSEL_QUOTES;
    const nextQuote = list[quoteIdx % list.length];
    setQuoteIdx((prev) => prev + 1);
    setActiveSpeech(nextQuote);
    onTapQuoteRef.current?.(nextQuote);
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
    const camera = new THREE.PerspectiveCamera(34, 1.0, 0.1, 30);
    camera.position.set(0, 1.48, 3.85);
    camera.lookAt(0, 0.96, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [envRT];

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x261d16, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5dc, 1.55);
    keyLight.position.set(2.4, 4.6, 3.4);
    if (!softwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfacc15, 0.85);
    rimLight.position.set(-2.6, 2.5, -2.5);
    scene.add(rimLight);

    // Materials with calibrated PBR finishes
    const mahoganyMat = new THREE.MeshStandardMaterial({
      color: 0x4b1d12,
      roughness: 0.4,
      metalness: 0.14,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.22,
      metalness: 0.9,
    });
    const robeMat = new THREE.MeshPhysicalMaterial({
      color: 0x161618,
      roughness: 0.68,
      metalness: 0.06,
      sheen: 0.55,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0x3f3f46),
    });
    const crimsonSashMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.52,
      metalness: 0.08,
    });
    const collarWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xfffefa,
      roughness: 0.65,
      metalness: 0.02,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xf6c9a5,
      roughness: 0.58,
      metalness: 0.02,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x1b1512,
      roughness: 0.48,
      metalness: 0.12,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a0a,
      roughness: 0.15,
      metalness: 0.1,
    });
    const cheekMat = new THREE.MeshStandardMaterial({
      color: 0xf87171,
      roughness: 0.8,
      transparent: true,
      opacity: 0.55,
    });
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
    });
    disposables.push(
      mahoganyMat,
      brassMat,
      robeMat,
      crimsonSashMat,
      collarWhiteMat,
      skinMat,
      hairMat,
      eyeMat,
      cheekMat,
      sparkMat
    );

    const root = new THREE.Group();
    scene.add(root);

    // 1. Courtroom Plinth Pedestal
    const plinthGeo = new THREE.CylinderGeometry(0.68, 0.78, 0.14, 32);
    const plinth = new THREE.Mesh(plinthGeo, mahoganyMat);
    plinth.position.y = 0.07;
    plinth.receiveShadow = true;
    root.add(plinth);

    const brassTrimGeo = new THREE.TorusGeometry(0.68, 0.024, 10, 36);
    brassTrimGeo.rotateX(Math.PI / 2);
    const brassTrim = new THREE.Mesh(brassTrimGeo, brassMat);
    brassTrim.position.y = 0.14;
    root.add(brassTrim);

    // 2. Sculpted Advocate Gown (Lathe silhouette)
    const gownPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.42, 0.0),
      new THREE.Vector2(0.36, 0.28),
      new THREE.Vector2(0.27, 0.56),
      new THREE.Vector2(0.24, 0.78),
      new THREE.Vector2(0.28, 0.95),
      new THREE.Vector2(0.14, 1.05),
      new THREE.Vector2(0.01, 1.07),
    ];
    const gownGeo = new THREE.LatheGeometry(gownPts, 28);
    const gown = new THREE.Mesh(gownGeo, robeMat);
    gown.position.y = 0.14;
    gown.castShadow = true;
    root.add(gown);

    // Crimson counsel stole lapels
    const stoleGeo = new THREE.BoxGeometry(0.08, 0.52, 0.05);
    const leftStole = new THREE.Mesh(stoleGeo, crimsonSashMat);
    leftStole.position.set(-0.1, 0.86, 0.24);
    leftStole.rotation.z = -0.14;
    leftStole.rotation.x = -0.14;
    root.add(leftStole);

    const rightStole = new THREE.Mesh(stoleGeo, crimsonSashMat);
    rightStole.position.set(0.1, 0.86, 0.24);
    rightStole.rotation.z = 0.14;
    rightStole.rotation.x = -0.14;
    root.add(rightStole);

    // White Barrister Collar & Dual Bands (Jabots)
    const collarBandGeo = new THREE.CylinderGeometry(0.145, 0.16, 0.08, 20);
    const collarBand = new THREE.Mesh(collarBandGeo, collarWhiteMat);
    collarBand.position.set(0, 1.19, 0.02);
    root.add(collarBand);

    const jabotGeo = new THREE.BoxGeometry(0.055, 0.18, 0.03);
    const jabotL = new THREE.Mesh(jabotGeo, collarWhiteMat);
    jabotL.position.set(-0.038, 1.07, 0.21);
    jabotL.rotation.z = -0.07;
    root.add(jabotL);

    const jabotR = new THREE.Mesh(jabotGeo, collarWhiteMat);
    jabotR.position.set(0.038, 1.07, 0.21);
    jabotR.rotation.z = 0.07;
    root.add(jabotR);

    // 3. Head Group (nods & tilts expressively)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.44, 0.02);
    root.add(headGroup);

    const neckGeo = new THREE.CylinderGeometry(0.075, 0.09, 0.14, 16);
    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.set(0, -0.18, 0);
    headGroup.add(neck);

    const headGeo = new THREE.SphereGeometry(0.25, 28, 24);
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.scale.set(1.02, 1.04, 0.96);
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Sleek dark hair crown + high bun + golden hairpin
    const hairCapGeo = new THREE.SphereGeometry(0.264, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
    hairCap.rotation.x = -0.35;
    hairCap.position.set(0, 0.02, -0.02);
    headGroup.add(hairCap);

    const bunGeo = new THREE.SphereGeometry(0.115, 20, 18);
    const bun = new THREE.Mesh(bunGeo, hairMat);
    bun.position.set(0, 0.22, -0.16);
    headGroup.add(bun);

    const pinShaftGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.34, 8);
    pinShaftGeo.rotateZ(Math.PI / 2 - 0.22);
    const hairpin = new THREE.Mesh(pinShaftGeo, brassMat);
    hairpin.position.set(0, 0.23, -0.16);
    headGroup.add(hairpin);

    const pinPearlGeo = new THREE.SphereGeometry(0.026, 12, 12);
    const pinPearl = new THREE.Mesh(pinPearlGeo, brassMat);
    pinPearl.position.set(0.17, 0.265, -0.16);
    headGroup.add(pinPearl);

    // Eyes, Cheeks, Glasses & Smile
    const eyeGeo = new THREE.SphereGeometry(0.026, 12, 12);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.085, 0.01, 0.22);
    headGroup.add(eyeL);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.085, 0.01, 0.22);
    headGroup.add(eyeR);

    const glassesRimGeo = new THREE.TorusGeometry(0.056, 0.008, 8, 24);
    const glassL = new THREE.Mesh(glassesRimGeo, brassMat);
    glassL.position.set(-0.085, 0.01, 0.238);
    headGroup.add(glassL);
    const glassR = new THREE.Mesh(glassesRimGeo, brassMat);
    glassR.position.set(0.085, 0.01, 0.238);
    headGroup.add(glassR);

    const bridgeGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.06, 8);
    bridgeGeo.rotateZ(Math.PI / 2);
    const bridge = new THREE.Mesh(bridgeGeo, brassMat);
    bridge.position.set(0, 0.018, 0.242);
    headGroup.add(bridge);

    const cheekGeo = new THREE.SphereGeometry(0.032, 10, 10);
    const cheekL = new THREE.Mesh(cheekGeo, cheekMat);
    cheekL.scale.set(1.2, 0.65, 0.3);
    cheekL.position.set(-0.135, -0.055, 0.195);
    headGroup.add(cheekL);
    const cheekR = new THREE.Mesh(cheekGeo, cheekMat);
    cheekR.scale.set(1.2, 0.65, 0.3);
    cheekR.position.set(0.135, -0.055, 0.195);
    headGroup.add(cheekR);

    const smileGeo = new THREE.TorusGeometry(0.045, 0.009, 8, 16, Math.PI * 0.78);
    const smile = new THREE.Mesh(smileGeo, crimsonSashMat);
    smile.rotation.z = Math.PI + Math.PI * 0.11;
    smile.position.set(0, -0.068, 0.225);
    headGroup.add(smile);

    // 4. Right Arm Holding Tiny Gavel (animates on tap!)
    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.28, 1.05, 0.05);
    root.add(rightArmPivot);

    const sleeveGeo = new THREE.CylinderGeometry(0.065, 0.085, 0.32, 14);
    const sleeveR = new THREE.Mesh(sleeveGeo, robeMat);
    sleeveR.position.set(0.06, -0.14, 0.07);
    sleeveR.rotation.z = 0.28;
    sleeveR.rotation.x = -0.35;
    rightArmPivot.add(sleeveR);

    const handGeo = new THREE.SphereGeometry(0.05, 14, 14);
    const handR = new THREE.Mesh(handGeo, skinMat);
    handR.position.set(0.12, -0.26, 0.15);
    rightArmPivot.add(handR);

    const miniHandleGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.28, 10);
    const miniHandle = new THREE.Mesh(miniHandleGeo, mahoganyMat);
    miniHandle.position.set(0.13, -0.15, 0.19);
    miniHandle.rotation.x = 0.45;
    rightArmPivot.add(miniHandle);

    const miniHeadGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.16, 16);
    miniHeadGeo.rotateZ(Math.PI / 2);
    const miniHead = new THREE.Mesh(miniHeadGeo, mahoganyMat);
    miniHead.position.set(0.13, -0.02, 0.25);
    rightArmPivot.add(miniHead);

    const miniBandGeo = new THREE.CylinderGeometry(0.058, 0.058, 0.024, 16);
    miniBandGeo.rotateZ(Math.PI / 2);
    const bandL = new THREE.Mesh(miniBandGeo, brassMat);
    bandL.position.set(0.07, -0.02, 0.25);
    rightArmPivot.add(bandL);
    const bandR = new THREE.Mesh(miniBandGeo, brassMat);
    bandR.position.set(0.19, -0.02, 0.25);
    rightArmPivot.add(bandR);

    // 5. Left Arm Holding Miniature Scales of Justice
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.28, 1.05, 0.05);
    root.add(leftArmPivot);

    const sleeveL = new THREE.Mesh(sleeveGeo, robeMat);
    sleeveL.position.set(-0.06, -0.14, 0.07);
    sleeveL.rotation.z = -0.28;
    sleeveL.rotation.x = -0.35;
    leftArmPivot.add(sleeveL);

    const handL = new THREE.Mesh(handGeo, skinMat);
    handL.position.set(-0.12, -0.26, 0.15);
    leftArmPivot.add(handL);

    const scaleStaffGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.34, 10);
    const scaleStaff = new THREE.Mesh(scaleStaffGeo, brassMat);
    scaleStaff.position.set(-0.14, -0.13, 0.18);
    leftArmPivot.add(scaleStaff);

    const scaleBeamPivot = new THREE.Group();
    scaleBeamPivot.position.set(-0.14, 0.03, 0.18);
    leftArmPivot.add(scaleBeamPivot);

    const scaleBeamGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.32, 8);
    scaleBeamGeo.rotateZ(Math.PI / 2);
    scaleBeamPivot.add(new THREE.Mesh(scaleBeamGeo, brassMat));

    const miniPanGeo = new THREE.CylinderGeometry(0.065, 0.035, 0.025, 14);
    const panL = new THREE.Mesh(miniPanGeo, brassMat);
    panL.position.set(-0.15, -0.11, 0);
    scaleBeamPivot.add(panL);
    const panR = new THREE.Mesh(miniPanGeo, brassMat);
    panR.position.set(0.15, -0.11, 0);
    scaleBeamPivot.add(panR);

    const cordGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.11, 6);
    const cordL = new THREE.Mesh(cordGeo, brassMat);
    cordL.position.set(-0.15, -0.055, 0);
    scaleBeamPivot.add(cordL);
    const cordR = new THREE.Mesh(cordGeo, brassMat);
    cordR.position.set(0.15, -0.055, 0);
    scaleBeamPivot.add(cordR);

    // 6. Celebratory Golden Sparks on Tap
    const sparkCount = 12;
    const sparkGeo = new THREE.OctahedronGeometry(0.028, 0);
    const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    root.add(sparks);
    const sparkDummy = new THREE.Object3D();
    for (let i = 0; i < sparkCount; i++) {
      sparkDummy.scale.setScalar(0);
      sparkDummy.updateMatrix();
      sparks.setMatrixAt(i, sparkDummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;

    disposables.push(
      plinthGeo,
      brassTrimGeo,
      gownGeo,
      stoleGeo,
      collarBandGeo,
      jabotGeo,
      neckGeo,
      headGeo,
      hairCapGeo,
      bunGeo,
      pinShaftGeo,
      pinPearlGeo,
      eyeGeo,
      glassesRimGeo,
      bridgeGeo,
      cheekGeo,
      smileGeo,
      sleeveGeo,
      handGeo,
      miniHandleGeo,
      miniHeadGeo,
      miniBandGeo,
      scaleStaffGeo,
      scaleBeamGeo,
      miniPanGeo,
      cordGeo,
      sparkGeo
    );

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
        yawRef.current += spinVelRef.current * dt;
        spinVelRef.current = THREE.MathUtils.damp(spinVelRef.current, 0, 5, dt);
        if (!reducedMotion && Math.abs(spinVelRef.current) < 0.02) {
          yawRef.current += Math.sin(elapsed * 0.9) * 0.0012;
        }
      }

      root.rotation.y = THREE.MathUtils.damp(root.rotation.y, yawRef.current, 9, dt);

      if (cheerImpulseRef.current > 0.001) {
        cheerImpulseRef.current = Math.max(0, cheerImpulseRef.current - dt * 1.35);
      }
      const c = cheerImpulseRef.current;

      // Gentle breathing bob + excited hop when tapped
      const hopY = c > 0 ? Math.sin(c * Math.PI) * 0.14 : 0;
      const idleBob = reducedMotion ? 0 : Math.sin(elapsed * 2.1) * 0.02;
      root.position.y = idleBob + hopY;

      // Expressive head nod + tilt
      headGroup.rotation.z = reducedMotion ? 0 : Math.sin(elapsed * 1.4) * 0.045;
      headGroup.rotation.x = c > 0 ? Math.sin(c * Math.PI * 2) * 0.14 : 0;

      // Right arm gavel wave on cheer
      const targetArmX = c > 0 ? -0.55 * Math.sin(c * Math.PI * 2) : Math.sin(elapsed * 1.8) * 0.06;
      rightArmPivot.rotation.x = THREE.MathUtils.damp(
        rightArmPivot.rotation.x,
        targetArmX,
        14,
        dt
      );

      // Left arm gentle balance
      leftArmPivot.rotation.x = reducedMotion ? 0 : -Math.sin(elapsed * 1.8) * 0.05;
      scaleBeamPivot.rotation.z = reducedMotion ? 0 : Math.sin(elapsed * 2.4) * 0.14 + c * 0.25;

      // Golden celebration sparks around counsel
      const sparkLife = c > 0.1 ? 1 - c : 0;
      for (let i = 0; i < sparkCount; i++) {
        if (sparkLife <= 0 || c <= 0.1) {
          sparkDummy.scale.setScalar(0);
        } else {
          const ang = (i / sparkCount) * Math.PI * 2 + elapsed * 2;
          const rad = 0.55 + sparkLife * 0.55;
          sparkDummy.position.set(
            Math.cos(ang) * rad,
            0.95 + Math.sin(sparkLife * Math.PI) * 0.72 + (i % 3) * 0.12,
            Math.sin(ang) * rad
          );
          sparkDummy.rotation.set(elapsed * 4 + i, elapsed * 3, i);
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
    return (
      <button
        type="button"
        onClick={triggerCheer}
        className="paper-card bg-[#fffefa] border-2 border-[#0a0a0a] p-3 flex flex-col items-center gap-2 cursor-pointer"
      >
        <LawyerWomanStickerSvg className="w-20 h-20" />
        <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#dc2626]">
          Advocate Mascot · Tap me
        </span>
      </button>
    );
  }

  return (
    <div className="flex flex-col items-center">
      <div
        role="button"
        tabIndex={0}
        aria-label="3D Lawyer Woman Mascot — drag to spin 360 or tap for her legal verdict"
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
          yawRef.current += dx * 0.016;
          spinVelRef.current = dx * 0.16;
          dragRef.current.lastX = e.clientX;
        }}
        onPointerUp={() => {
          const wasTap = !dragRef.current.moved;
          dragRef.current.active = false;
          if (wasTap) {
            triggerCheer();
          }
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerCheer();
          }
        }}
        style={{ touchAction: 'none' }}
        className={`relative cursor-grab active:cursor-grabbing select-none focus-visible:outline-2 focus-visible:outline-[#dc2626] ${
          compact
            ? 'w-[175px] h-[185px] sm:w-[205px] sm:h-[210px]'
            : 'w-[220px] h-[220px] sm:w-[250px] sm:h-[245px]'
        }`}
      >
        <div ref={mountRef} className="w-full h-full pointer-events-none" />
      </div>

      <span className="bg-[#0a0a0a] text-[#facc15] border border-[#0a0a0a] px-2.5 py-0.5 font-type text-[9.5px] font-bold uppercase tracking-[0.16em]">
        ⚖ Advocate Mascot · Tap or Drag 3D
      </span>

      {activeSpeech && (
        <div className="paper-card mt-2 max-w-[260px] bg-[#fef9c3] border-2 border-[#0a0a0a] px-3 py-1.5 font-hand font-bold text-lg leading-tight text-[#0a0a0a] anim-treat-pop">
          “{activeSpeech}”
        </div>
      )}
    </div>
  );
}
