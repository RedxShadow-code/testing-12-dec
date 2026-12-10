import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PaperCarSvg } from './PaperMotifs';

interface BirthdayDrive3DProps {
  engineOn: boolean;
  onToggleEngine: () => void;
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

function createRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, width, height);

    // Fine asphalt speckle
    for (let i = 0; i < 1600; i++) {
      const x = (i * 73) % width;
      const y = (i * 137) % height;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Crisp outer shoulder lines
    ctx.fillStyle = 'rgba(255, 254, 250, 0.42)';
    ctx.fillRect(0, 18, width, 4);
    ctx.fillRect(0, height - 22, width, 4);

    // Repeating yellow center dashes
    ctx.fillStyle = '#facc15';
    for (let x = 12; x < width; x += 64) {
      ctx.fillRect(x, height / 2 - 4, 34, 8);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(5, 1);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function BirthdayDrive3D({
  engineOn,
  onToggleEngine,
}: BirthdayDrive3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineOnRef = useRef(engineOn);
  engineOnRef.current = engineOn;

  const targetOrbitRef = useRef({ yaw: 0.48, pitch: 0.24 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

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

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x09090b);
    scene.fog = new THREE.FogExp2(0x09090b, 0.048);

    const camera = new THREE.PerspectiveCamera(36, 2.5, 0.1, 80);
    camera.position.set(3.2, 1.85, 5.2);
    camera.lookAt(0.4, 0.45, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [envRT];

    // Night-sky cool hemisphere + warm moonlight rim
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x18181b, 0.65);
    scene.add(hemi);

    const moonLight = new THREE.DirectionalLight(0xe0e7ff, 1.35);
    moonLight.position.set(-4, 6, 4);
    if (!softwareGl) {
      moonLight.castShadow = true;
      moonLight.shadow.mapSize.set(512, 512);
      moonLight.shadow.camera.near = 1;
      moonLight.shadow.camera.far = 20;
      moonLight.shadow.camera.left = -5;
      moonLight.shadow.camera.right = 5;
      moonLight.shadow.camera.top = 5;
      moonLight.shadow.camera.bottom = -5;
      moonLight.shadow.bias = -0.0005;
    }
    scene.add(moonLight);

    const warmRim = new THREE.DirectionalLight(0xfacc15, 0.55);
    warmRim.position.set(5, 2.8, -3.5);
    scene.add(warmRim);

    // Asphalt Highway Strip at y = 0
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const roadTex = createRoadTexture(maxAniso);
    disposables.push(roadTex);

    const roadGeo = new THREE.PlaneGeometry(36, 4.4);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.85,
      metalness: 0.06,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    scene.add(road);
    disposables.push(roadGeo, roadMat);

    // Distant night horizon curb & subtle ground beyond road
    const groundGeo = new THREE.PlaneGeometry(50, 26);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x09090b,
      roughness: 0.96,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.025;
    scene.add(ground);
    disposables.push(groundGeo, groundMat);

    // Soft contact shadow directly under the convertible
    const shadowGeo = new THREE.PlaneGeometry(3.4, 1.7);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.015, 0);
    scene.add(contactShadow);
    disposables.push(shadowGeo, shadowMat);

    // Scrolling roadside amber mileposts (InstancedMesh)
    const postCount = 24;
    const postGeo = new THREE.BoxGeometry(0.08, 0.42, 0.08);
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      emissive: new THREE.Color(0xfacc15),
      emissiveIntensity: 0.65,
      roughness: 0.4,
      metalness: 0.4,
    });
    const posts = new THREE.InstancedMesh(postGeo, postMat, postCount);
    posts.frustumCulled = false;
    scene.add(posts);
    disposables.push(postGeo, postMat);

    // Distant starry sky dots (InstancedMesh)
    const starCount = softwareGl ? 36 : 72;
    const starGeo = new THREE.SphereGeometry(0.055, 6, 6);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const starDummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i++) {
      const sx = -18 + ((i * 5.7) % 36);
      const sy = 1.6 + ((i * 1.9) % 5.5);
      const sz = -6 - ((i * 3.1) % 10);
      starDummy.position.set(sx, sy, sz);
      starDummy.scale.setScalar(0.6 + (i % 4) * 0.25);
      starDummy.updateMatrix();
      stars.setMatrixAt(i, starDummy.matrix);
    }
    stars.computeBoundingSphere();
    scene.add(stars);
    disposables.push(starGeo, starMat);

    // Sculpted Multi-Part 3D Crimson Convertible Roadster (facing +X)
    const carGroup = new THREE.Group();
    scene.add(carGroup);

    const chassisGroup = new THREE.Group();
    carGroup.add(chassisGroup);

    const paintMat = new THREE.MeshPhysicalMaterial({
      color: 0xb91c1c,
      roughness: 0.22,
      metalness: 0.45,
      clearcoat: 1.0,
      clearcoatRoughness: 0.14,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f4f5,
      roughness: 0.15,
      metalness: 0.92,
    });
    const interiorMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.78,
      metalness: 0.05,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.88,
      metalness: 0.08,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: softwareGl ? 0.42 : 0.72,
      transmission: softwareGl ? 0 : 0.78,
      ior: 1.5,
      clearcoat: 1.0,
    });
    const headlightBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color(0xfacc15),
      emissiveIntensity: 2.8,
      roughness: 0.2,
    });
    const tailLightMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 1.9,
      roughness: 0.25,
    });
    disposables.push(
      paintMat,
      chromeMat,
      interiorMat,
      darkTrimMat,
      glassMat,
      headlightBulbMat,
      tailLightMat
    );

    // 1. Lower Underbody Chassis
    const underGeo = new THREE.BoxGeometry(2.74, 0.2, 1.18);
    const underMesh = new THREE.Mesh(underGeo, darkTrimMat);
    underMesh.position.set(0, 0.3, 0);
    chassisGroup.add(underMesh);
    disposables.push(underGeo);

    // 2. Sculpted Main Body Side Sills + Hood + Trunk
    const hoodGeo = new THREE.BoxGeometry(1.05, 0.34, 1.24);
    const hoodMesh = new THREE.Mesh(hoodGeo, paintMat);
    hoodMesh.position.set(0.84, 0.54, 0);
    hoodMesh.castShadow = true;
    chassisGroup.add(hoodMesh);

    const trunkGeo = new THREE.BoxGeometry(0.74, 0.38, 1.24);
    const trunkMesh = new THREE.Mesh(trunkGeo, paintMat);
    trunkMesh.position.set(-0.98, 0.56, 0);
    trunkMesh.castShadow = true;
    chassisGroup.add(trunkMesh);

    // Side doors around open convertible cockpit
    const doorGeo = new THREE.BoxGeometry(0.98, 0.34, 0.14);
    const leftDoor = new THREE.Mesh(doorGeo, paintMat);
    leftDoor.position.set(-0.14, 0.54, -0.55);
    leftDoor.castShadow = true;
    const rightDoor = new THREE.Mesh(doorGeo, paintMat);
    rightDoor.position.set(-0.14, 0.54, 0.55);
    rightDoor.castShadow = true;
    chassisGroup.add(leftDoor, rightDoor);

    // Interior tan cabin floor & seats
    const cabinFloorGeo = new THREE.BoxGeometry(0.94, 0.12, 0.96);
    const cabinFloor = new THREE.Mesh(cabinFloorGeo, darkTrimMat);
    cabinFloor.position.set(-0.14, 0.42, 0);
    chassisGroup.add(cabinFloor);

    const seatBackGeo = new THREE.BoxGeometry(0.14, 0.38, 0.36);
    const seatL = new THREE.Mesh(seatBackGeo, interiorMat);
    seatL.position.set(-0.36, 0.68, -0.26);
    seatL.rotation.z = 0.18;
    const seatR = new THREE.Mesh(seatBackGeo, interiorMat);
    seatR.position.set(-0.36, 0.68, 0.26);
    seatR.rotation.z = 0.18;
    chassisGroup.add(seatL, seatR);
    disposables.push(hoodGeo, trunkGeo, doorGeo, cabinFloorGeo, seatBackGeo);

    // Chrome Front & Rear Bumpers + Side Trim
    const bumperGeo = new THREE.BoxGeometry(0.12, 0.11, 1.32);
    const frontBumper = new THREE.Mesh(bumperGeo, chromeMat);
    frontBumper.position.set(1.4, 0.34, 0);
    const rearBumper = new THREE.Mesh(bumperGeo, chromeMat);
    rearBumper.position.set(-1.39, 0.35, 0);
    chassisGroup.add(frontBumper, rearBumper);

    const trimGeo = new THREE.BoxGeometry(2.68, 0.04, 1.27);
    const sideTrim = new THREE.Mesh(trimGeo, chromeMat);
    sideTrim.position.set(0, 0.52, 0);
    chassisGroup.add(sideTrim);
    disposables.push(bumperGeo, trimGeo);

    // Raked Chrome-Framed Windshield
    const windshieldGroup = new THREE.Group();
    windshieldGroup.position.set(0.36, 0.72, 0);
    windshieldGroup.rotation.z = 0.48;
    chassisGroup.add(windshieldGroup);

    const glassGeo = new THREE.BoxGeometry(0.03, 0.42, 1.1);
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.position.y = 0.2;
    windshieldGroup.add(glassMesh);

    const frameTopGeo = new THREE.BoxGeometry(0.05, 0.04, 1.18);
    const frameTop = new THREE.Mesh(frameTopGeo, chromeMat);
    frameTop.position.y = 0.42;
    windshieldGroup.add(frameTop);

    const pillarGeo = new THREE.BoxGeometry(0.05, 0.44, 0.04);
    const pillarL = new THREE.Mesh(pillarGeo, chromeMat);
    pillarL.position.set(0, 0.2, -0.57);
    const pillarR = new THREE.Mesh(pillarGeo, chromeMat);
    pillarR.position.set(0, 0.2, 0.57);
    windshieldGroup.add(pillarL, pillarR);
    disposables.push(glassGeo, frameTopGeo, pillarGeo);

    // Twin Headlights + Volumetric Cone Beams + Tail Lights
    const lampGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.06, 16);
    lampGeo.rotateZ(Math.PI / 2);
    const beamGeo = new THREE.ConeGeometry(0.55, 2.8, 18, 1, true);
    beamGeo.translate(0, -1.4, 0);
    beamGeo.rotateZ(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beamMeshes: THREE.Mesh[] = [];

    [-0.42, 0.42].forEach((zOff) => {
      const head = new THREE.Mesh(lampGeo, headlightBulbMat);
      head.position.set(1.37, 0.54, zOff);
      chassisGroup.add(head);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(1.4, 0.54, zOff);
      chassisGroup.add(beam);
      beamMeshes.push(beam);

      const tail = new THREE.Mesh(lampGeo, tailLightMat);
      tail.position.set(-1.35, 0.57, zOff);
      chassisGroup.add(tail);
    });
    disposables.push(lampGeo, beamGeo, beamMat);

    // Headlight SpotLight casting warm yellow glow onto asphalt
    const headSpot = new THREE.SpotLight(
      0xfef08a,
      6.5,
      10,
      Math.PI / 5,
      0.55,
      1.6
    );
    headSpot.position.set(1.38, 0.58, 0);
    headSpot.target.position.set(5.2, 0, 0);
    chassisGroup.add(headSpot);
    chassisGroup.add(headSpot.target);

    // 4 Spinning Wheels (rubber tire + chrome hubcap)
    const tireGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 24);
    tireGeo.rotateX(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.19, 16);
    rimGeo.rotateX(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.26, 0.04, 0.2);

    const wheelNodes: THREE.Group[] = [];
    const wheelCoords: Array<[number, number]> = [
      [0.86, -0.62],
      [0.86, 0.62],
      [-0.86, -0.62],
      [-0.86, 0.62],
    ];
    wheelCoords.forEach(([wx, wz]) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.28, wz);
      const tire = new THREE.Mesh(tireGeo, darkTrimMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, chromeMat);
      const spokeA = new THREE.Mesh(spokeGeo, chromeMat);
      const spokeB = new THREE.Mesh(spokeGeo, chromeMat);
      spokeB.rotation.z = Math.PI / 2;
      wg.add(tire, rim, spokeA, spokeB);
      carGroup.add(wg);
      wheelNodes.push(wg);
    });
    disposables.push(tireGeo, rimGeo, spokeGeo);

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
    let scrollDist = 0;
    let currentYaw = targetOrbitRef.current.yaw;
    let currentPitch = targetOrbitRef.current.pitch;
    const postDummy = new THREE.Object3D();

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
      const active = engineOnRef.current;

      if (!reducedMotion) {
        const speed = active ? 2.4 : 0.45;
        scrollDist += dt * speed;
        roadTex.offset.x = -scrollDist * 0.48;

        wheelNodes.forEach((w) => {
          w.rotation.z -= dt * speed * 3.8;
        });

        chassisGroup.position.y = active
          ? Math.sin(now * 0.032) * 0.007
          : 0;
      }

      // Position roadside mileposts along far edge & near shoulder
      for (let i = 0; i < postCount; i++) {
        const half = postCount / 2;
        const laneIndex = i % half;
        const zSide = i < half ? -2.35 : 2.35;
        const spacing = 3.0;
        const rawX =
          ((laneIndex * spacing - scrollDist * 1.8) % (half * spacing)) -
          (half * spacing) / 2;
        const wrappedX = rawX < -18 ? rawX + half * spacing : rawX;
        postDummy.position.set(wrappedX, 0.21, zSide);
        postDummy.updateMatrix();
        posts.setMatrixAt(i, postDummy.matrix);
      }
      posts.instanceMatrix.needsUpdate = true;

      // Toggle headlight brightness smoothly
      const targetBeam = active ? 1 : 0.28;
      headlightBulbMat.emissiveIntensity = THREE.MathUtils.damp(
        headlightBulbMat.emissiveIntensity,
        targetBeam * 2.8,
        8,
        dt
      );
      headSpot.intensity = THREE.MathUtils.damp(
        headSpot.intensity,
        active ? 7.2 : 1.8,
        8,
        dt
      );
      beamMat.opacity = THREE.MathUtils.damp(
        beamMat.opacity,
        active ? 0.18 : 0.04,
        8,
        dt
      );

      // Orbit camera cleanly around roadster
      currentYaw = THREE.MathUtils.damp(
        currentYaw,
        targetOrbitRef.current.yaw,
        8,
        dt
      );
      currentPitch = THREE.MathUtils.damp(
        currentPitch,
        targetOrbitRef.current.pitch,
        8,
        dt
      );
      const radius = 5.4;
      camera.position.set(
        Math.sin(currentYaw) * Math.cos(currentPitch) * radius,
        0.55 + Math.sin(currentPitch) * radius,
        Math.cos(currentYaw) * Math.cos(currentPitch) * radius
      );
      camera.lookAt(0.35, 0.45, 0);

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
      <div className="relative w-full h-36 bg-[#171717] border-y-4 border-[#262626] overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-12 bg-[#111111] border-b border-white/10 flex items-center justify-around px-6 font-type text-[10px] tracking-[0.2em] text-[#737373]"
        >
          <span>MILE 12</span>
          <span>·</span>
          <span className="text-[#facc15]/80">ROUTE 27 · BIRTHDAY EXPRESS</span>
          <span>·</span>
          <span>MILE 00</span>
        </div>
        <div className="anim-road-dash absolute left-0 right-0 top-[82px] h-1.5" />
        <div className="anim-car-cross absolute top-[54px] flex items-center">
          <PaperCarSvg className="w-24 h-12 drop-shadow-[2px_3px_0_rgba(0,0,0,0.8)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full border-y-4 border-[#262626] bg-[#09090b] relative select-none">
      <div
        role="button"
        tabIndex={0}
        aria-label="Interactive 3D Midnight Drive convertible — drag to orbit view or tap to toggle headlights and engine"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            lastX: e.clientX,
            lastY: e.clientY,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          const dy = e.clientY - dragRef.current.lastY;
          if (
            Math.hypot(
              e.clientX - dragRef.current.startX,
              e.clientY - dragRef.current.startY
            ) > 6
          ) {
            dragRef.current.moved = true;
          }
          targetOrbitRef.current.yaw = THREE.MathUtils.clamp(
            targetOrbitRef.current.yaw - dx * 0.008,
            -1.45,
            1.45
          );
          targetOrbitRef.current.pitch = THREE.MathUtils.clamp(
            targetOrbitRef.current.pitch + dy * 0.005,
            0.08,
            0.62
          );
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
        }}
        onPointerUp={() => {
          const wasTap = !dragRef.current.moved;
          dragRef.current.active = false;
          if (wasTap) {
            onToggleEngine();
          }
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleEngine();
          }
        }}
        className="w-full h-52 sm:h-64 cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-[#facc15]"
      >
        <div ref={mountRef} className="w-full h-full pointer-events-none" />
      </div>

      <div className="bg-[#111111] border-t border-white/10 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 font-type text-[10px] uppercase tracking-[0.16em] text-[#a3a3a3]">
        <span>Route 27 · Midnight Express</span>
        <span className="text-[#facc15]">
          {engineOn ? 'High Beams Active' : 'Cruising Low Beams'} · Drag to orbit
        </span>
      </div>
    </div>
  );
}
