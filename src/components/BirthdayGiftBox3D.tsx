import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type GiftUnwrapStage = 'wrapped' | 'ribbon-untied' | 'lid-open';

interface BirthdayGiftBox3DProps {
  stage: GiftUnwrapStage;
  onUntieRibbon: () => void;
  onLidOpened: () => void;
  onLiftProgressChange?: (pct: number) => void;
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

function createPaperBoxTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(180, 140, 60, 0.08)';
    ctx.lineWidth = 1;
    for (let i = -size; i < size * 2; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - size, size);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(10, 10, 10, 0.28)';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, size - 8, size - 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGold27Texture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
    g.addColorStop(0, '#fffbeb');
    g.addColorStop(0.65, '#fde047');
    g.addColorStop(0.92, '#eab308');
    g.addColorStop(1, '#a16207');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#0a0a0a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 110, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#b91c1c';
    ctx.font = 'italic bold 114px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('27', 128, 134);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createKeepsakeNoteTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fffefa';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 1.5;
    for (let y = 56; y < h - 24; y += 26) {
      ctx.beginPath();
      ctx.moveTo(18, y);
      ctx.lineTo(w - 18, y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(42, 0);
    ctx.lineTo(42, h);
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('Table No. 27', 58, 42);

    ctx.fillStyle = '#0a0a0a';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('Happy Birthday', 58, 102);
    ctx.fillText('Unfold your', 58, 154);
    ctx.fillText('keepsake note', 58, 206);

    ctx.strokeStyle = '#0a0a0a';
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, w - 6, h - 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function BirthdayGiftBox3D({
  stage,
  onUntieRibbon,
  onLidOpened,
  onLiftProgressChange,
}: BirthdayGiftBox3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<GiftUnwrapStage>(stage);
  stageRef.current = stage;

  const onUntieRef = useRef(onUntieRibbon);
  onUntieRef.current = onUntieRibbon;
  const onOpenedRef = useRef(onLidOpened);
  onOpenedRef.current = onLidOpened;
  const onLiftChangeRef = useRef(onLiftProgressChange);
  onLiftChangeRef.current = onLiftProgressChange;

  const hoveredRef = useRef(false);
  const spinVelocityRef = useRef(0);
  const manualYawRef = useRef(0.36);
  const manualLiftRef = useRef(0);
  const lastReportedPctRef = useRef(-1);

  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
    verticalLift: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
    verticalLift: false,
  });

  const [fallbackActive, setFallbackActive] = useState(false);

  // Sync manual lift when stage resets to wrapped
  useEffect(() => {
    if (stage === 'wrapped' || stage === 'ribbon-untied') {
      manualLiftRef.current = 0;
    } else if (stage === 'lid-open') {
      manualLiftRef.current = 1;
    }
  }, [stage]);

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
    renderer.toneMappingExposure = 1.06;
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
    const camera = new THREE.PerspectiveCamera(34, 1.35, 0.1, 40);
    camera.position.set(0, 2.35, 4.75);
    camera.lookAt(0, 0.78, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [envRT];

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x261d16, 0.8);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5dc, 1.55);
    keyLight.position.set(2.8, 4.8, 3.4);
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

    const rimLight = new THREE.DirectionalLight(0xfde047, 0.78);
    rimLight.position.set(-3, 2.4, -2.6);
    scene.add(rimLight);

    const innerGlowLight = new THREE.PointLight(0xfacc15, 0.25, 4.5, 1.8);
    innerGlowLight.position.set(0, 1.05, 0.15);
    scene.add(innerGlowLight);

    const boxTex = createPaperBoxTexture();
    const sealTex = createGold27Texture();
    const cardTex = createKeepsakeNoteTexture();
    disposables.push(boxTex, sealTex, cardTex);

    const paperMat = new THREE.MeshStandardMaterial({
      map: boxTex,
      roughness: 0.72,
      metalness: 0.04,
    });
    const velvetMat = new THREE.MeshStandardMaterial({
      color: 0x450a0a,
      roughness: 0.92,
      metalness: 0.02,
    });
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      roughness: 0.34,
      metalness: 0.06,
      sheen: 0.9,
      sheenColor: new THREE.Color(0xfca5a5),
      clearcoat: 0.28,
      transparent: true,
      opacity: 1,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.22,
      metalness: 0.9,
    });
    const goldCoinMat = new THREE.MeshStandardMaterial({
      map: sealTex,
      roughness: 0.26,
      metalness: 0.72,
    });
    const cardMat = new THREE.MeshStandardMaterial({
      map: cardTex,
      roughness: 0.65,
      metalness: 0.03,
    });
    disposables.push(
      paperMat,
      velvetMat,
      ribbonMat,
      goldMat,
      goldCoinMat,
      cardMat
    );

    const root = new THREE.Group();
    scene.add(root);

    // 1. Parchment table coaster grounded at y = 0
    const matGeo = new THREE.CylinderGeometry(1.42, 1.46, 0.04, 48);
    const matMat = new THREE.MeshStandardMaterial({
      color: 0xf5f0e4,
      roughness: 0.86,
      metalness: 0.02,
    });
    const coaster = new THREE.Mesh(matGeo, matMat);
    coaster.position.y = 0.02;
    coaster.receiveShadow = true;
    root.add(coaster);
    disposables.push(matGeo, matMat);

    // 2. Box Base (y = 0.04 .. 1.02)
    const baseGroup = new THREE.Group();
    baseGroup.position.y = 0.04;
    root.add(baseGroup);

    const boxGeo = new THREE.BoxGeometry(1.32, 0.98, 1.32);
    const boxMesh = new THREE.Mesh(boxGeo, paperMat);
    boxMesh.position.y = 0.49;
    boxMesh.castShadow = true;
    boxMesh.receiveShadow = true;
    baseGroup.add(boxMesh);
    disposables.push(boxGeo);

    // Crimson velvet recessed cavity & gold inner trim rim
    const cavityGeo = new THREE.BoxGeometry(1.2, 0.14, 1.2);
    const cavityMesh = new THREE.Mesh(cavityGeo, velvetMat);
    cavityMesh.position.y = 0.93;
    baseGroup.add(cavityMesh);

    const trimRimGeo = new THREE.BoxGeometry(1.34, 0.05, 1.34);
    const trimRim = new THREE.Mesh(trimRimGeo, goldMat);
    trimRim.position.y = 0.97;
    baseGroup.add(trimRim);
    disposables.push(cavityGeo, trimRimGeo);

    // Base wrapping ribbons (slide outward & vanish when untied)
    const baseRibbonGroup = new THREE.Group();
    baseGroup.add(baseRibbonGroup);

    const bandZGeo = new THREE.BoxGeometry(0.24, 0.99, 1.35);
    const bandZ = new THREE.Mesh(bandZGeo, ribbonMat);
    bandZ.position.y = 0.495;
    bandZ.castShadow = true;
    baseRibbonGroup.add(bandZ);

    const bandXGeo = new THREE.BoxGeometry(1.35, 0.99, 0.24);
    const bandX = new THREE.Mesh(bandXGeo, ribbonMat);
    bandX.position.y = 0.495;
    bandX.castShadow = true;
    baseRibbonGroup.add(bandX);
    disposables.push(bandZGeo, bandXGeo);

    // Metallic Gold "27" Medallion mounted on front face
    const coinFrameGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.04, 32);
    const coinFrame = new THREE.Mesh(coinFrameGeo, goldMat);
    coinFrame.rotation.x = Math.PI / 2;
    coinFrame.position.set(0, 0.5, 0.675);
    baseGroup.add(coinFrame);

    const coinFaceGeo = new THREE.CircleGeometry(0.22, 32);
    const coinFace = new THREE.Mesh(coinFaceGeo, goldCoinMat);
    coinFace.position.set(0, 0.5, 0.697);
    baseGroup.add(coinFace);
    disposables.push(coinFrameGeo, coinFaceGeo);

    // 3. Emerging Keepsake Note Card + Wax Seal inside the box
    const emergedCardGroup = new THREE.Group();
    emergedCardGroup.position.set(0, 0.7, 0);
    root.add(emergedCardGroup);

    const noteGeo = new THREE.BoxGeometry(0.86, 1.06, 0.035);
    const noteMesh = new THREE.Mesh(noteGeo, cardMat);
    noteMesh.castShadow = true;
    emergedCardGroup.add(noteMesh);

    const miniSealGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.02, 24);
    miniSealGeo.rotateX(Math.PI / 2);
    const miniSeal = new THREE.Mesh(miniSealGeo, goldCoinMat);
    miniSeal.position.set(0.24, -0.34, 0.025);
    emergedCardGroup.add(miniSeal);
    disposables.push(noteGeo, miniSealGeo);

    // 4. Articulated Lid Group pivoted at back edge so it lifts upward & hinges open smoothly
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 1.01, -0.7);
    root.add(lidPivot);

    const lidLocal = new THREE.Group();
    lidLocal.position.set(0, 0, 0.7);
    lidPivot.add(lidLocal);

    const lidGeo = new THREE.BoxGeometry(1.44, 0.22, 1.44);
    const lidMesh = new THREE.Mesh(lidGeo, paperMat);
    lidMesh.position.y = 0.08;
    lidMesh.castShadow = true;
    lidMesh.receiveShadow = true;
    lidLocal.add(lidMesh);

    const lidGoldLiningGeo = new THREE.BoxGeometry(1.38, 0.02, 1.38);
    const lidGoldLining = new THREE.Mesh(lidGoldLiningGeo, goldMat);
    lidGoldLining.position.y = -0.025;
    lidLocal.add(lidGoldLining);
    disposables.push(lidGeo, lidGoldLiningGeo);

    // Lid ribbons & sculpted 4-loop bow (unties and lifts off cleanly when unwrapped)
    const bowReleaseGroup = new THREE.Group();
    lidLocal.add(bowReleaseGroup);

    const lidRibbonZGeo = new THREE.BoxGeometry(0.25, 0.24, 1.465);
    const lidRibbonZ = new THREE.Mesh(lidRibbonZGeo, ribbonMat);
    lidRibbonZ.position.y = 0.085;
    bowReleaseGroup.add(lidRibbonZ);

    const lidRibbonXGeo = new THREE.BoxGeometry(1.465, 0.24, 0.25);
    const lidRibbonX = new THREE.Mesh(lidRibbonXGeo, ribbonMat);
    lidRibbonX.position.y = 0.085;
    bowReleaseGroup.add(lidRibbonX);
    disposables.push(lidRibbonZGeo, lidRibbonXGeo);

    const bowGroup = new THREE.Group();
    bowGroup.position.y = 0.22;
    bowReleaseGroup.add(bowGroup);

    const knotGeo = new THREE.SphereGeometry(0.11, 18, 16);
    knotGeo.scale(1.1, 0.72, 1.1);
    const knot = new THREE.Mesh(knotGeo, ribbonMat);
    knot.position.y = 0.05;
    knot.castShadow = true;
    bowGroup.add(knot);
    disposables.push(knotGeo);

    const loopGeo = new THREE.TorusGeometry(0.19, 0.055, 14, 28);
    const loopAngles = [Math.PI * 0.22, Math.PI * 0.78, Math.PI * 1.22, Math.PI * 1.78];
    loopAngles.forEach((ang) => {
      const loop = new THREE.Mesh(loopGeo, ribbonMat);
      loop.position.set(Math.cos(ang) * 0.17, 0.11, Math.sin(ang) * 0.17);
      loop.rotation.y = -ang;
      loop.rotation.z = 0.42;
      loop.scale.set(1.18, 0.8, 0.62);
      loop.castShadow = true;
      bowGroup.add(loop);
    });
    disposables.push(loopGeo);

    const buildTail = (dirSign: number) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.04, 0),
        new THREE.Vector3(dirSign * 0.2, 0.05, 0.22),
        new THREE.Vector3(dirSign * 0.34, -0.02, 0.44),
      ]);
      const geo = new THREE.TubeGeometry(curve, 16, 0.042, 8, false);
      disposables.push(geo);
      const mesh = new THREE.Mesh(geo, ribbonMat);
      mesh.scale.set(1.2, 0.32, 1);
      return mesh;
    };
    bowGroup.add(buildTail(-1), buildTail(1));

    // 5. Instanced 3D confetti & golden burst particles
    const sparkleCount = softwareGl ? 18 : 34;
    const sparkleGeo = new THREE.PlaneGeometry(0.085, 0.085);
    const sparkleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const sparkles = new THREE.InstancedMesh(sparkleGeo, sparkleMat, sparkleCount);
    const sparkleData = Array.from({ length: sparkleCount }, (_, idx) => {
      const a = (idx / sparkleCount) * Math.PI * 2;
      return {
        angle: a,
        radius: 0.5 + (idx % 5) * 0.24,
        speed: 0.6 + (idx % 5) * 0.18,
        phase: (idx * 0.27) % 1,
        spin: 2.2 + (idx % 3) * 1.5,
      };
    });
    const sparkleColors = [
      new THREE.Color(0xfacc15),
      new THREE.Color(0xdc2626),
      new THREE.Color(0xfffefa),
      new THREE.Color(0x16a34a),
    ];
    for (let i = 0; i < sparkleCount; i++) {
      sparkles.setColorAt(i, sparkleColors[i % sparkleColors.length]);
    }
    if (sparkles.instanceColor) sparkles.instanceColor.needsUpdate = true;
    sparkles.frustumCulled = false;
    root.add(sparkles);
    disposables.push(sparkleGeo, sparkleMat);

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
    let ribbonRelease = stageRef.current === 'wrapped' ? 0 : 1;
    let lidOpenProgress = stageRef.current === 'lid-open' ? 1 : 0;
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
      const curStage = stageRef.current;

      if (!dragStateRef.current.active) {
        const targetYawSpeed = curStage === 'lid-open' ? 0.16 : hoveredRef.current ? 0.14 : 0.34;
        manualYawRef.current +=
          targetYawSpeed * dt + spinVelocityRef.current * dt;
        spinVelocityRef.current = THREE.MathUtils.damp(
          spinVelocityRef.current,
          0,
          4.5,
          dt
        );
      }
      root.rotation.y = THREE.MathUtils.damp(
        root.rotation.y,
        manualYawRef.current,
        10,
        dt
      );

      // 1. Smoothly animate crimson ribbon untie & float-away
      const targetRibbon = curStage === 'wrapped' && manualLiftRef.current < 0.05 ? 0 : 1;
      ribbonRelease = THREE.MathUtils.damp(ribbonRelease, targetRibbon, 7.5, dt);

      ribbonMat.opacity = Math.max(0, 1 - ribbonRelease * 1.1);
      baseRibbonGroup.scale.set(
        1 + ribbonRelease * 0.24,
        Math.max(0.01, 1 - ribbonRelease * 0.65),
        1 + ribbonRelease * 0.24
      );
      baseRibbonGroup.visible = ribbonRelease < 0.96;

      bowReleaseGroup.position.y = ribbonRelease * 0.75;
      bowReleaseGroup.rotation.y = ribbonRelease * 1.1;
      bowReleaseGroup.scale.setScalar(Math.max(0.01, 1 - ribbonRelease * 0.92));
      bowReleaseGroup.visible = ribbonRelease < 0.96;

      // 2. Interactive drag-to-lift OR full stage lid-lift & tilt animation
      const targetLift =
        curStage === 'lid-open'
          ? 1
          : Math.max(
              manualLiftRef.current,
              hoveredRef.current ? 0.12 : 0
            );
      lidOpenProgress = THREE.MathUtils.damp(lidOpenProgress, targetLift, 8.5, dt);

      const reportedPct = Math.round(THREE.MathUtils.clamp(lidOpenProgress, 0, 1) * 100);
      if (reportedPct !== lastReportedPctRef.current) {
        lastReportedPctRef.current = reportedPct;
        onLiftChangeRef.current?.(reportedPct);
      }

      // First lift straight up off rim lip (0..0.3), then hinge backward smoothly (0.2..1.0)
      const verticalLift = Math.min(1, lidOpenProgress / 0.35) * 0.22 + Math.max(0, lidOpenProgress - 0.35) * 0.26;
      const hingeAngle = Math.max(0, (lidOpenProgress - 0.12) / 0.88) * 1.48;
      lidPivot.position.y = 1.01 + verticalLift;
      lidPivot.rotation.x = -hingeAngle;

      // 3. Emerging keepsake note rises smoothly from inside box when lid lifts
      const cardRise = Math.max(0, (lidOpenProgress - 0.25) / 0.75);
      emergedCardGroup.visible = cardRise > 0.02;
      emergedCardGroup.position.y = 0.62 + cardRise * 1.18 + Math.sin(elapsed * 2.2) * 0.03 * cardRise;
      emergedCardGroup.rotation.x = -0.18 * cardRise;
      emergedCardGroup.scale.setScalar(0.55 + cardRise * 0.48);

      innerGlowLight.intensity = 0.25 + lidOpenProgress * 6.5;

      root.position.y = Math.sin(elapsed * 1.8) * 0.02 * (1 - lidOpenProgress * 0.7);

      const burstScale =
        curStage === 'lid-open'
          ? 1.75
          : curStage === 'ribbon-untied' || hoveredRef.current
          ? 1.15
          : 0.68;
      for (let i = 0; i < sparkleCount; i++) {
        const s = sparkleData[i];
        const t = (elapsed * s.speed + s.phase) % 1;
        const r = s.radius * (0.65 + t * 0.75 * burstScale);
        const y = 0.55 + t * (1.75 * burstScale);
        dummy.position.set(
          Math.cos(s.angle + elapsed * 0.42) * r,
          y,
          Math.sin(s.angle + elapsed * 0.42) * r
        );
        dummy.rotation.set(elapsed * s.spin, elapsed * s.spin * 0.7, i);
        const sc =
          Math.sin(t * Math.PI) *
          (curStage === 'lid-open' ? 1.4 : curStage === 'ribbon-untied' ? 1.05 : 0.75);
        dummy.scale.setScalar(Math.max(0.01, sc));
        dummy.updateMatrix();
        sparkles.setMatrixAt(i, dummy.matrix);
      }
      sparkles.instanceMatrix.needsUpdate = true;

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
        onClick={() => {
          if (stage === 'wrapped') onUntieRibbon();
          else onLidOpened();
        }}
        aria-label="Tap wrapped keepsake box 27 to unwrap"
        className="relative w-28 h-28 bg-[#fef08a] border-[3px] border-[#0a0a0a] shadow-[4px_5px_0_#0a0a0a] flex items-center justify-center mb-5 cursor-pointer"
      >
        {stage === 'wrapped' && (
          <>
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-3.5 bg-[#dc2626] border-x border-[#0a0a0a]"
            />
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-3.5 bg-[#dc2626] border-y border-[#0a0a0a]"
            />
          </>
        )}
        <span
          aria-hidden="true"
          className="relative z-10 w-10 h-10 rounded-full bg-[#fffefa] border-2 border-[#0a0a0a] flex items-center justify-center font-hand font-bold text-2xl text-[#dc2626]"
        >
          27
        </span>
      </button>
    );
  }

  return (
    <div className="flex flex-col items-center mb-3">
      <div
        role="button"
        tabIndex={0}
        aria-label={
          stage === 'wrapped'
            ? 'Interactive 3D Keepsake Gift Box 27 — drag left or right to inspect, tap to untie ribbon, or drag upward to lift lid'
            : stage === 'ribbon-untied'
            ? 'Interactive 3D Keepsake Box with ribbon untied — drag upward to peel open the 3D lid or tap to open'
            : 'Open 3D Keepsake Gift Box with floating note — drag to spin'
        }
        onPointerEnter={() => {
          hoveredRef.current = true;
        }}
        onPointerLeave={() => {
          hoveredRef.current = false;
          dragStateRef.current.active = false;
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragStateRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            lastX: e.clientX,
            lastY: e.clientY,
            moved: false,
            verticalLift: false,
          };
        }}
        onPointerMove={(e) => {
          const d = dragStateRef.current;
          if (!d.active) return;
          const totalDx = Math.abs(e.clientX - d.startX);
          const totalDy = Math.abs(e.clientY - d.startY);
          const dx = e.clientX - d.lastX;
          const dy = e.clientY - d.lastY;

          if (Math.hypot(totalDx, totalDy) > 6) {
            d.moved = true;
            if (!d.verticalLift && totalDy > totalDx * 1.15 && d.startY - e.clientY > 10) {
              d.verticalLift = true;
            }
          }

          if (d.verticalLift && stageRef.current !== 'lid-open') {
            if (stageRef.current === 'wrapped') {
              onUntieRef.current();
            }
            const nextLift = THREE.MathUtils.clamp(
              manualLiftRef.current + -dy * 0.009,
              0,
              1
            );
            manualLiftRef.current = nextLift;
            if (nextLift >= 0.58) {
              manualLiftRef.current = 1;
              d.active = false;
              onOpenedRef.current();
            }
          } else {
            manualYawRef.current += dx * 0.015;
            spinVelocityRef.current = dx * 0.14;
          }

          d.lastX = e.clientX;
          d.lastY = e.clientY;
        }}
        onPointerUp={() => {
          const d = dragStateRef.current;
          const wasTap = !d.moved;
          d.active = false;
          if (d.verticalLift && stageRef.current !== 'lid-open') {
            if (manualLiftRef.current >= 0.45) {
              manualLiftRef.current = 1;
              onOpenedRef.current();
            } else {
              manualLiftRef.current = 0;
            }
            return;
          }
          if (wasTap) {
            if (stageRef.current === 'wrapped') {
              onUntieRef.current();
            } else if (stageRef.current === 'ribbon-untied') {
              onOpenedRef.current();
            }
          }
        }}
        onPointerCancel={() => {
          dragStateRef.current.active = false;
          if (stageRef.current !== 'lid-open') {
            manualLiftRef.current = 0;
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (stage === 'wrapped') onUntieRibbon();
            else if (stage === 'ribbon-untied') onLidOpened();
          }
        }}
        style={{ touchAction: 'none' }}
        className="w-[265px] h-[215px] sm:w-[325px] sm:h-[250px] cursor-grab active:cursor-grabbing select-none focus-visible:outline-2 focus-visible:outline-[#dc2626]"
      >
        <div
          ref={containerRef}
          className="w-full h-full pointer-events-none"
        />
      </div>
      <span className="font-type text-[9.5px] uppercase tracking-[0.16em] text-[#525252] mb-1">
        {stage === 'wrapped'
          ? 'Drag sideways to spin · Tap box or drag lid up to unwrap'
          : stage === 'ribbon-untied'
          ? 'Ribbon untied · Drag upward to lift 3D lid or tap box'
          : '3D Lid lifted · Drag to inspect keepsake inside'}
      </span>
    </div>
  );
}
