import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useReducedMotion } from 'motion/react';
import { soundEngine } from '../lib/sound';
import { ScrambleTextReveal, SplitTextReveal } from './KineticText';

export interface FlythroughMemoryItem {
  id: string;
  label: string;
  caption: string;
  era?: string;
  imageUrl?: string | null;
}

interface MemoryRailFlythrough3DProps {
  recipientName: string;
  items: FlythroughMemoryItem[];
}

interface CorridorStation {
  title: string;
  caption: string;
  era: string;
  side: -1 | 1;
  railT: number;
  imageUrl?: string | null;
}

// Pre-allocated math helpers at module scope to prevent per-frame GC pressure
const _railPos = new THREE.Vector3();
const _railTarget = new THREE.Vector3();
const _frameCenter = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _sideVec = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);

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

function drawMemoryCanvasBase(
  canvas: HTMLCanvasElement,
  station: CorridorStation,
  index: number,
  loadedImg?: HTMLImageElement | null
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Crisp archival cream border
  ctx.fillStyle = '#fffefa';
  ctx.fillRect(0, 0, w, h);

  // Subtle paper weave lines
  ctx.strokeStyle = 'rgba(10, 10, 10, 0.04)';
  ctx.lineWidth = 1;
  for (let y = 14; y < h; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Photo aperture area
  const pad = 28;
  const winX = pad;
  const winY = pad;
  const winW = w - pad * 2;
  const winH = Math.round(h * 0.68);

  const palettes = [
    ['#7f1d1d', '#dc2626', '#facc15'],
    ['#1c1917', '#991b1b', '#fde047'],
    ['#27272a', '#b45309', '#fef08a'],
    ['#450a0a', '#dc2626', '#fffefa'],
    ['#18181b', '#7f1d1d', '#facc15'],
    ['#292524', '#991b1b', '#fef9c3'],
  ];
  const [c0, c1, c2] = palettes[index % palettes.length];

  if (loadedImg && loadedImg.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(winX, winY, winW, winH);
    ctx.clip();
    const imgAspect = loadedImg.naturalWidth / loadedImg.naturalHeight;
    const boxAspect = winW / winH;
    let drawW = winW;
    let drawH = winH;
    let drawX = winX;
    let drawY = winY;
    if (imgAspect > boxAspect) {
      drawW = winH * imgAspect;
      drawX = winX - (drawW - winW) / 2;
    } else {
      drawH = winW / imgAspect;
      drawY = winY - (drawH - winH) / 2;
    }
    ctx.drawImage(loadedImg, drawX, drawY, drawW, drawH);
    ctx.restore();
  } else {
    const grad = ctx.createLinearGradient(winX, winY, winX + winW, winY + winH);
    grad.addColorStop(0, c0);
    grad.addColorStop(1, c1);
    ctx.fillStyle = grad;
    ctx.fillRect(winX, winY, winW, winH);

    // Decorative aperture sun / emblem
    ctx.strokeStyle = c2;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(w / 2, winY + winH / 2, winW * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = c2;
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`FRAME 0${index + 1}`, w / 2, winY + winH / 2 - 12);

    ctx.fillStyle = 'rgba(255, 254, 250, 0.86)';
    ctx.font = '15px monospace';
    ctx.fillText(station.era.toUpperCase(), w / 2, winY + winH / 2 + 20);
  }

  // Ink frame border
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 4;
  ctx.strokeRect(winX, winY, winW, winH);

  // Caption footer
  ctx.fillStyle = '#0a0a0a';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titleText =
    station.title.length > 22
      ? `${station.title.slice(0, 21)}…`
      : station.title;
  ctx.fillText(titleText, w / 2, winY + winH + 44);

  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(`TABLE NO. 27 · #${index + 1}`, w / 2, h - 28);
}

function createSoftGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(254, 240, 138, 1)');
    grad.addColorStop(0.45, 'rgba(250, 204, 21, 0.55)');
    grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function MemoryRailFlythrough3D({
  recipientName,
  items,
}: MemoryRailFlythrough3DProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [activeStationIdx, setActiveStationIdx] = useState(0);
  const [scrollPct, setScrollPct] = useState(0);

  const stations = useMemo<CorridorStation[]>(() => {
    const defaults: Array<{ title: string; caption: string; era: string }> = [
      {
        title: 'First Morning Espresso',
        caption: 'Two ceramic cups, quiet sunlight, and zero rush.',
        era: 'Café Morning',
      },
      {
        title: 'Polaroid Margin Notes',
        caption: 'Little scribbles in crimson ink saved for this birthday.',
        era: 'Snapshots',
      },
      {
        title: 'Casebooks & Midnight Coffee',
        caption: 'Every brief read late into the night turned into pride.',
        era: 'Counsel Years',
      },
      {
        title: 'Butterflies on the Tablecloth',
        caption: 'Small folded notes waiting right beneath the spotlight.',
        era: 'Keepsakes',
      },
      {
        title: '35mm Print Issue · Vol. 27',
        caption: 'Curated frames gliding down the midnight cinema corridor.',
        era: 'Print Archive',
      },
      {
        title: `For ${recipientName} Tonight`,
        caption: 'Ahead lies the Frame Room — keep scrolling into the lights.',
        era: 'Table No. 27',
      },
    ];

    return defaults.map((def, idx) => {
      const source = items[idx];
      return {
        title: source?.label || def.title,
        caption: source?.caption || def.caption,
        era: source?.era || def.era,
        side: idx % 2 === 0 ? -1 : 1,
        railT: 0.1 + idx * 0.155,
        imageUrl: source?.imageUrl ?? null,
      };
    });
  }, [items, recipientName]);

  const stationsRef = useRef(stations);
  stationsRef.current = stations;

  const activeIdxRef = useRef(0);
  const scrollPctRef = useRef(0);

  useEffect(() => {
    const outer = outerRef.current;
    const container = mountRef.current;
    if (!outer || !container || prefersReduced) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const softwareGl = detectSoftwareGl(renderer);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = false;
    renderer.setPixelRatio(
      softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setClearColor(0x100a08, 1);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);

    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const disposables: Array<{ dispose: () => void }> = [];

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x100a08);
    scene.fog = new THREE.FogExp2(0x100a08, 0.044);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();
    disposables.push(envRT);

    const camera = new THREE.PerspectiveCamera(46, 1.6, 0.1, 110);

    // Warm Cinema Corridor Lighting
    const hemi = new THREE.HemisphereLight(0xfef08a, 0x261210, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.9);
    keyLight.position.set(5, 10, 12);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdc2626, 0.85);
    rimLight.position.set(-6, 4, -22);
    scene.add(rimLight);

    // 3D Curved Camera Rail Path (S-curve winding smoothly into the night gallery)
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.4, 15),
      new THREE.Vector3(-1.8, 1.65, 5),
      new THREE.Vector3(1.9, 1.45, -7),
      new THREE.Vector3(-1.7, 1.85, -19),
      new THREE.Vector3(1.6, 1.5, -31),
      new THREE.Vector3(0, 1.6, -44),
    ]);

    // Brass Floor Guide Rail + Crimson Velvet Center Runner
    const railPoints = railCurve.getPoints(120).map((p) => new THREE.Vector3(p.x, -0.85, p.z));
    const floorTrackCurve = new THREE.CatmullRomCurve3(railPoints);
    const railGeo = new THREE.TubeGeometry(floorTrackCurve, 110, 0.055, 8, false);
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.78,
      roughness: 0.28,
    });
    const crimsonVelvetMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      metalness: 0.05,
      roughness: 0.85,
    });
    const darkTimberMat = new THREE.MeshStandardMaterial({
      color: 0x1c1714,
      metalness: 0.12,
      roughness: 0.64,
    });
    const creamMatBoard = new THREE.MeshStandardMaterial({
      color: 0xfffefa,
      metalness: 0.02,
      roughness: 0.72,
    });
    disposables.push(railGeo, brassMat, crimsonVelvetMat, darkTimberMat, creamMatBoard);

    const brassRailMesh = new THREE.Mesh(railGeo, brassMat);
    scene.add(brassRailMesh);

    // Instanced brass cinema dolly sleepers along the floor rail
    const sleeperGeo = new THREE.BoxGeometry(1.5, 0.05, 0.14);
    const sleeperCount = 46;
    const sleeperInstanced = new THREE.InstancedMesh(
      sleeperGeo,
      crimsonVelvetMat,
      sleeperCount
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < sleeperCount; i++) {
      const t = i / (sleeperCount - 1);
      floorTrackCurve.getPointAt(t, _railPos);
      floorTrackCurve.getTangentAt(t, _tangent);
      dummy.position.copy(_railPos).setY(-0.92);
      dummy.lookAt(_railPos.x + _tangent.x, -0.92, _railPos.z + _tangent.z);
      dummy.updateMatrix();
      sleeperInstanced.setMatrixAt(i, dummy.matrix);
    }
    sleeperInstanced.instanceMatrix.needsUpdate = true;
    scene.add(sleeperInstanced);
    disposables.push(sleeperGeo);

    // Brass Cinema Archways + Warm Lantern Globes
    const archGeo = new THREE.TorusGeometry(3.45, 0.055, 10, 48, Math.PI * 1.18);
    const lanternGlobeGeo = new THREE.SphereGeometry(0.14, 14, 14);
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.85,
      roughness: 0.2,
    });
    disposables.push(archGeo, lanternGlobeGeo, lanternGlowMat);

    const archTimes = [0.14, 0.31, 0.48, 0.65, 0.82, 0.96];
    archTimes.forEach((t, idx) => {
      railCurve.getPointAt(t, _railPos);
      railCurve.getTangentAt(t, _tangent);
      const archGroup = new THREE.Group();
      archGroup.position.set(_railPos.x, 0.45, _railPos.z);
      archGroup.lookAt(
        _railPos.x + _tangent.x,
        0.45,
        _railPos.z + _tangent.z
      );

      const arch = new THREE.Mesh(archGeo, brassMat);
      arch.rotation.z = -Math.PI * 0.09;
      archGroup.add(arch);

      const bulb = new THREE.Mesh(lanternGlobeGeo, lanternGlowMat);
      bulb.position.set(0, 3.45, 0);
      archGroup.add(bulb);

      if (idx % 2 === 0) {
        const pt = new THREE.PointLight(0xfacc15, 3.2, 12, 1.8);
        pt.position.set(0, 3.1, 0);
        archGroup.add(pt);
      }

      scene.add(archGroup);
    });

    // Composite 3D Memory Plate Stations along left & right edges of the rail
    const backingGeo = new THREE.BoxGeometry(2.35, 2.85, 0.14);
    const matGeo = new THREE.BoxGeometry(2.12, 2.62, 0.05);
    const photoPlaneGeo = new THREE.PlaneGeometry(1.94, 2.42);
    const bracketGeo = new THREE.BoxGeometry(0.24, 0.24, 0.18);
    const waxSealGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 18);
    disposables.push(backingGeo, matGeo, photoPlaneGeo, bracketGeo, waxSealGeo);

    const stationGroups: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];

    stationsRef.current.forEach((station, idx) => {
      const stationGroup = new THREE.Group();
      const safeStationT = THREE.MathUtils.clamp(station.railT, 0, 0.99);
      railCurve.getPointAt(safeStationT, _railPos);
      railCurve.getTangentAt(safeStationT, _tangent);
      _sideVec.crossVectors(_tangent, _upVec).normalize();

      const offsetDist = 2.15 * station.side;
      _frameCenter
        .copy(_railPos)
        .addScaledVector(_sideVec, offsetDist)
        .setY(1.45 + (idx % 2 === 0 ? 0.18 : -0.14));

      stationGroup.position.copy(_frameCenter);
      // Angle the framed keepsake slightly inward toward the approaching rail camera
      const lookPos = railCurve.getPointAt(Math.max(0, safeStationT - 0.08));
      stationGroup.lookAt(lookPos.x, _frameCenter.y, lookPos.z);

      // Composite Multi-Part Framed Plate:
      // 1. Dark beveled timber backing
      const backing = new THREE.Mesh(backingGeo, darkTimberMat);
      stationGroup.add(backing);

      // 2. Cream paper mat inset
      const matBoard = new THREE.Mesh(matGeo, creamMatBoard);
      matBoard.position.z = 0.065;
      stationGroup.add(matBoard);

      // 3. Procedural / Photo CanvasTexture print face
      const pCanvas = document.createElement('canvas');
      pCanvas.width = 384;
      pCanvas.height = 480;
      drawMemoryCanvasBase(pCanvas, station, idx, null);
      const tex = new THREE.CanvasTexture(pCanvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;

      if (station.imageUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          drawMemoryCanvasBase(pCanvas, station, idx, img);
          tex.needsUpdate = true;
        };
        img.src = station.imageUrl;
      }

      const printMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.42,
        metalness: 0.02,
      });
      disposables.push(tex, printMat);

      const printPlane = new THREE.Mesh(photoPlaneGeo, printMat);
      printPlane.position.z = 0.095;
      stationGroup.add(printPlane);

      // 4. Four brass corner photo brackets
      const corners: Array<[number, number]> = [
        [-1.08, 1.32],
        [1.08, 1.32],
        [-1.08, -1.32],
        [1.08, -1.32],
      ];
      corners.forEach(([cx, cy]) => {
        const bracket = new THREE.Mesh(bracketGeo, brassMat);
        bracket.position.set(cx, cy, 0.03);
        stationGroup.add(bracket);
      });

      // 5. Crimson wax seal pin at bottom corner
      const wax = new THREE.Mesh(waxSealGeo, crimsonVelvetMat);
      wax.rotation.x = Math.PI / 2;
      wax.position.set(0.74, -1.04, 0.11);
      stationGroup.add(wax);

      scene.add(stationGroup);
      stationGroups.push({
        group: stationGroup,
        baseY: _frameCenter.y,
        phase: idx * 1.15,
      });
    });

    // Warm Floating Dust Motes along the corridor
    const moteCount = softwareGl ? 120 : 280;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 11;
      motePos[i * 3 + 1] = -0.5 + Math.random() * 5.2;
      motePos[i * 3 + 2] = 16 - Math.random() * 62;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteSprite = createSoftGlowSpriteTexture();
    const moteMat = new THREE.PointsMaterial({
      size: 0.16,
      map: moteSprite,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);
    disposables.push(moteGeo, moteSprite, moteMat);

    // Resize Observer
    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    // Track normalized pointer offset for subtle live camera head-turn
    let ptrX = 0;
    let ptrY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      ptrX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptrY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    // Compute scrubbed progress directly from scroll position within tall sticky container
    let targetT = 0;
    let currentT = 0;
    const computeScrollProgress = () => {
      const rect = outer.getBoundingClientRect();
      const totalScroll = Math.max(1, outer.offsetHeight - window.innerHeight);
      const rawRatio = Number.isFinite(rect.top) ? -rect.top / totalScroll : 0;
      const raw = Number.isFinite(rawRatio)
        ? THREE.MathUtils.clamp(rawRatio, 0, 1)
        : 0;
      targetT = raw * 0.94;
      const pct = Math.round(raw * 100);
      if (Math.abs(pct - scrollPctRef.current) >= 1) {
        scrollPctRef.current = pct;
        setScrollPct(pct);
      }

      // Find nearest station to highlight in HUD
      let closestIdx = 0;
      let bestDist = Infinity;
      stationsRef.current.forEach((st, idx) => {
        const d = Math.abs(targetT - st.railT);
        if (d < bestDist) {
          bestDist = d;
          closestIdx = idx;
        }
      });
      if (closestIdx !== activeIdxRef.current) {
        activeIdxRef.current = closestIdx;
        setActiveStationIdx(closestIdx);
        soundEngine.playRailClickTick(closestIdx);
      }
    };
    computeScrollProgress();
    window.addEventListener('scroll', computeScrollProgress, { passive: true });

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    let rafId = 0;
    let lastTime = performance.now();
    let disposed = false;

    const animate = (now: number) => {
      if (disposed) return;
      const safeNow = Number.isFinite(now) ? now : performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (safeNow - lastTime) / 1000));
      lastTime = safeNow;

      const dampedT = THREE.MathUtils.damp(currentT, targetT, 6.2, dt);
      currentT = Number.isFinite(dampedT)
        ? THREE.MathUtils.clamp(dampedT, 0, 0.99)
        : 0;
      const lookT = THREE.MathUtils.clamp(currentT + 0.085, 0, 0.995);

      railCurve.getPointAt(currentT, _railPos);
      railCurve.getPointAt(lookT, _railTarget);

      // Gentle breathing + pointer parallax around the curved camera rail
      camera.position.set(
        _railPos.x + ptrX * 0.34,
        _railPos.y + Math.sin(now * 0.0014) * 0.05 - ptrY * 0.18,
        _railPos.z
      );
      camera.lookAt(
        _railTarget.x + ptrX * 0.6,
        _railTarget.y - 0.08 - ptrY * 0.25,
        _railTarget.z
      );

      // Gentle float on suspended memory plates
      for (let i = 0; i < stationGroups.length; i++) {
        const sg = stationGroups[i];
        sg.group.position.y = sg.baseY + Math.sin(now * 0.0016 + sg.phase) * 0.07;
      }

      motes.rotation.z = Math.sin(now * 0.00025) * 0.03;

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', computeScrollProgress);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [prefersReduced]);

  const activeStation = stations[activeStationIdx] ?? stations[0];

  // Fallback for prefers-reduced-motion or unavailable WebGL
  if (prefersReduced || webglUnavailable) {
    return (
      <section className="relative bg-[#100a08] text-white px-5 py-16 border-y-2 border-[#facc15]/40">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-8">
            <span className="font-type text-xs uppercase tracking-[0.18em] text-[#facc15]">
              Memory Corridor · Keepsake Lineup
            </span>
            <h2 className="font-hand font-bold text-4xl sm:text-5xl text-white mt-1">
              Six Frames Along the Table No. 27 Rail
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {stations.map((st, idx) => (
              <div
                key={`${st.title}-${idx}`}
                className="paper-card bg-[#fffefa] text-[#0a0a0a] p-4 border-2 border-[#0a0a0a] text-left"
              >
                <span className="font-type text-[10px] font-bold uppercase tracking-widest text-[#dc2626]">
                  Frame 0{idx + 1} · {st.era}
                </span>
                <h3 className="font-hand font-bold text-2xl mt-1 leading-tight">
                  {st.title}
                </h3>
                <p className="font-type text-xs text-[#404040] mt-1.5">
                  {st.caption}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={outerRef}
      aria-label="Scroll-driven 3D memory fly-through"
      className="relative h-[275svh] bg-[#100a08] text-white border-y-2 border-[#facc15]/35"
    >
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        {/* Isolated WebGL Canvas Container */}
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />

        {/* Semantic HUD Overlay (zero backdrop-blur over WebGL canvas) */}
        <div className="relative z-10 pointer-events-none h-full max-w-5xl mx-auto px-5 py-7 sm:py-9 flex flex-col justify-between">
          {/* Top Editorial Title Bar */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="bg-[#0a0a0a]/90 border-2 border-[#facc15]/60 px-4 py-2.5 shadow-[4px_4px_0_rgba(0,0,0,0.85)]">
              <span className="font-type text-[10px] uppercase tracking-[0.2em] text-[#facc15] block">
                <ScrambleTextReveal
                  text="Scroll-Driven Camera Rail · 3D Gallery"
                  durationMs={640}
                />
              </span>
              <SplitTextReveal
                as="h2"
                text="Gliding Through Table No. 27"
                staggerMs={20}
                className="font-hand font-bold text-3xl sm:text-4xl text-white leading-none mt-0.5"
              />
            </div>

            <div className="bg-[#0a0a0a]/90 border border-[#facc15]/45 px-3 py-1.5 font-type text-[10px] uppercase tracking-[0.16em] text-[#fef08a] tabular-nums">
              Rail {scrollPct}% · Frame 0{activeStationIdx + 1} / 0{stations.length}
            </div>
          </div>

          {/* Bottom Synchronized Station Caption & Hairline Rail Gauge */}
          <div className="flex flex-col gap-2.5 max-w-xl">
            <div
              key={activeStationIdx}
              className="anim-stepped-pop bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] px-4 py-3.5 shadow-[5px_6px_0_rgba(0,0,0,0.8)] text-left"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626]">
                  Waypoint 0{activeStationIdx + 1} · {activeStation.era}
                </span>
                <span className="font-type text-[9.5px] uppercase tracking-wider text-[#525252]">
                  Scroll down to fly deeper ↓
                </span>
              </div>
              <h3 className="font-hand font-bold text-2xl sm:text-3xl leading-none text-[#0a0a0a]">
                {activeStation.title}
              </h3>
              <p className="font-type text-xs text-[#262626] mt-1.5">
                {activeStation.caption}
              </p>
            </div>

            {/* Scrubbed Camera Rail Progress Hairline */}
            <div className="h-[3px] w-full bg-white/20 overflow-hidden">
              <div
                className="h-full bg-[#facc15] transition-[width] duration-75"
                style={{ width: `${Math.max(4, scrollPct)}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
