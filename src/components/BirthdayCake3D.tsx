import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BirthdayCakeSvg } from './PaperMotifs';

interface BirthdayCake3DProps {
  candlesLit: boolean;
  onBlowCandles?: () => void;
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

function createCandleStripeTexture(colorHex: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fffefa';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = colorHex;
    for (let i = -size; i < size * 2; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 12, 0);
      ctx.lineTo(i + 12 + size, size);
      ctx.lineTo(i + size, size);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createGoldTopperTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
    g.addColorStop(0, '#fffbeb');
    g.addColorStop(0.6, '#facc15');
    g.addColorStop(1, '#b45309');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 128, 110, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#991b1b';
    ctx.font = 'italic bold 112px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('27', 128, 134);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function BirthdayCake3D({
  candlesLit,
  onBlowCandles,
}: BirthdayCake3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const candlesLitRef = useRef(candlesLit);
  candlesLitRef.current = candlesLit;

  const hoveredRef = useRef(false);
  const manualYawRef = useRef(0.35);
  const spinVelocityRef = useRef(0);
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
    const camera = new THREE.PerspectiveCamera(34, 1.25, 0.1, 40);
    camera.position.set(0, 2.35, 4.6);
    camera.lookAt(0, 0.92, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [envRT];

    // Warm candlelight + cool night fill
    const hemi = new THREE.HemisphereLight(0xfef3c7, 0x1c1917, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    keyLight.position.set(2.5, 4.8, 3.4);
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

    const rimLight = new THREE.DirectionalLight(0xfca5a5, 0.7);
    rimLight.position.set(-3, 2.5, -2.5);
    scene.add(rimLight);

    // Dynamic warm flickering candlelight point light over the top tier
    const candlePointLight = new THREE.PointLight(0xfbbf24, 5.5, 6, 1.8);
    candlePointLight.position.set(0, 1.92, 0);
    scene.add(candlePointLight);

    const root = new THREE.Group();
    scene.add(root);

    // 1. Fluted Porcelain Pedestal Stand (LatheGeometry grounded at y = 0)
    const porcelainMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffefa,
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
    });
    const platePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.68, 0.0),
      new THREE.Vector2(0.7, 0.05),
      new THREE.Vector2(0.24, 0.14),
      new THREE.Vector2(0.18, 0.34),
      new THREE.Vector2(0.22, 0.42),
      new THREE.Vector2(1.42, 0.45),
      new THREE.Vector2(1.48, 0.51),
      new THREE.Vector2(1.44, 0.54),
      new THREE.Vector2(0.0, 0.52),
    ];
    const standGeo = new THREE.LatheGeometry(platePoints, 42);
    const standMesh = new THREE.Mesh(standGeo, porcelainMat);
    standMesh.castShadow = true;
    standMesh.receiveShadow = true;
    root.add(standMesh);
    disposables.push(porcelainMat, standGeo);

    // 2. Two-Tier Frosted Celebration Cake
    const frostingMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.68,
      metalness: 0.02,
    });
    const berryGlazeMat = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.75,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.22,
      metalness: 0.88,
    });
    const topperTex = createGoldTopperTexture();
    const topperMat = new THREE.MeshStandardMaterial({
      map: topperTex,
      roughness: 0.26,
      metalness: 0.72,
    });
    disposables.push(frostingMat, berryGlazeMat, goldMat, topperTex, topperMat);

    const tier1Geo = new THREE.CylinderGeometry(1.12, 1.15, 0.54, 40);
    const tier1 = new THREE.Mesh(tier1Geo, frostingMat);
    tier1.position.y = 0.79;
    tier1.castShadow = true;
    tier1.receiveShadow = true;
    root.add(tier1);

    // Crimson ribbon band around lower tier base
    const bandGeo = new THREE.CylinderGeometry(1.16, 1.16, 0.08, 40);
    const band = new THREE.Mesh(bandGeo, berryGlazeMat);
    band.position.y = 0.57;
    root.add(band);

    const tier2Geo = new THREE.CylinderGeometry(0.76, 0.78, 0.48, 36);
    const tier2 = new THREE.Mesh(tier2Geo, frostingMat);
    tier2.position.y = 1.3;
    tier2.castShadow = true;
    tier2.receiveShadow = true;
    root.add(tier2);
    disposables.push(tier1Geo, bandGeo, tier2Geo);

    // Scalloped buttercream piping pearls around both tiers (InstancedMesh)
    const pearlGeo = new THREE.SphereGeometry(0.068, 12, 10);
    const pearlMat = new THREE.MeshStandardMaterial({
      color: 0xfffefa,
      roughness: 0.45,
      metalness: 0.02,
    });
    const totalPearls = 22 + 16;
    const pearls = new THREE.InstancedMesh(pearlGeo, pearlMat, totalPearls);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 1.14, 1.04, Math.sin(a) * 1.14);
      dummy.scale.set(1, 0.85, 1);
      dummy.updateMatrix();
      pearls.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 0.77, 1.52, Math.sin(a) * 0.77);
      dummy.scale.set(0.85, 0.75, 0.85);
      dummy.updateMatrix();
      pearls.setMatrixAt(22 + i, dummy.matrix);
    }
    pearls.computeBoundingSphere();
    root.add(pearls);
    disposables.push(pearlGeo, pearlMat);

    // Confetti sprinkles around top tier (InstancedMesh)
    const sprinkleCount = 28;
    const sprinkleGeo = new THREE.CapsuleGeometry(0.018, 0.05, 4, 6);
    const sprinkleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.1,
    });
    const sprinkles = new THREE.InstancedMesh(
      sprinkleGeo,
      sprinkleMat,
      sprinkleCount
    );
    const sprinklePalette = [
      new THREE.Color(0xdc2626),
      new THREE.Color(0xfacc15),
      new THREE.Color(0xec4899),
      new THREE.Color(0x38bdf8),
    ];
    for (let i = 0; i < sprinkleCount; i++) {
      const a = (i / sprinkleCount) * Math.PI * 2 + 0.14;
      const tier = i % 2 === 0;
      const r = tier ? 0.94 : 0.62;
      const y = tier ? 1.07 : 1.55;
      dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      dummy.rotation.set(0.4, a, 0.8);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      sprinkles.setMatrixAt(i, dummy.matrix);
      sprinkles.setColorAt(i, sprinklePalette[i % sprinklePalette.length]);
    }
    if (sprinkles.instanceColor) sprinkles.instanceColor.needsUpdate = true;
    sprinkles.computeBoundingSphere();
    root.add(sprinkles);
    disposables.push(sprinkleGeo, sprinkleMat);

    // Center "27" Gold Medallion Topper on a slender stem
    const stemGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.36, 10);
    const stem = new THREE.Mesh(stemGeo, goldMat);
    stem.position.set(0, 1.71, -0.14);
    root.add(stem);

    const topperRimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.03, 28);
    topperRimGeo.rotateX(Math.PI / 2);
    const topperRim = new THREE.Mesh(topperRimGeo, goldMat);
    topperRim.position.set(0, 1.92, -0.14);
    root.add(topperRim);

    const topperFaceGeo = new THREE.CircleGeometry(0.16, 28);
    const topperFace = new THREE.Mesh(topperFaceGeo, topperMat);
    topperFace.position.set(0, 1.92, -0.123);
    root.add(topperFace);
    disposables.push(stemGeo, topperRimGeo, topperFaceGeo);

    // 3. Five Striped Birthday Candles + Animated Flames + Extinguished Smoke
    const candleColors = ['#dc2626', '#2563eb', '#eab308', '#16a34a', '#db2777'];
    const candleGeo = new THREE.CylinderGeometry(0.036, 0.038, 0.38, 16);
    const wickGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.05, 8);
    const wickMat = new THREE.MeshStandardMaterial({
      color: 0x171717,
      roughness: 0.95,
    });
    const flameOuterGeo = new THREE.ConeGeometry(0.042, 0.14, 14);
    flameOuterGeo.translate(0, 0.07, 0);
    const flameInnerGeo = new THREE.SphereGeometry(0.022, 12, 10);
    flameInnerGeo.scale(0.85, 1.65, 0.85);
    flameInnerGeo.translate(0, 0.045, 0);

    const flameOuterMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.92,
    });
    const flameInnerMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.98,
    });

    const smokeGeo = new THREE.SphereGeometry(0.032, 8, 8);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xe5e5e5,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    disposables.push(
      candleGeo,
      wickGeo,
      wickMat,
      flameOuterGeo,
      flameInnerGeo,
      flameOuterMat,
      flameInnerMat,
      smokeGeo,
      smokeMat
    );

    const flameNodes: Array<{ group: THREE.Group; phase: number }> = [];
    const smokeNodes: Array<{ mesh: THREE.Mesh; phase: number }> = [];

    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * 0.78 + (i / 4) * Math.PI * 0.56;
      const cx = Math.cos(a) * 0.42;
      const cz = Math.sin(a) * 0.42 + 0.16;

      const stripeTex = createCandleStripeTexture(candleColors[i]);
      const candleMat = new THREE.MeshStandardMaterial({
        map: stripeTex,
        roughness: 0.46,
        metalness: 0.04,
      });
      disposables.push(stripeTex, candleMat);

      const candle = new THREE.Mesh(candleGeo, candleMat);
      candle.position.set(cx, 1.72, cz);
      candle.castShadow = true;
      root.add(candle);

      const wick = new THREE.Mesh(wickGeo, wickMat);
      wick.position.set(cx, 1.93, cz);
      root.add(wick);

      const flameGroup = new THREE.Group();
      flameGroup.position.set(cx, 1.95, cz);
      const outer = new THREE.Mesh(flameOuterGeo, flameOuterMat);
      const inner = new THREE.Mesh(flameInnerGeo, flameInnerMat);
      flameGroup.add(outer, inner);
      root.add(flameGroup);
      flameNodes.push({ group: flameGroup, phase: i * 1.37 });

      const smoke = new THREE.Mesh(smokeGeo, smokeMat);
      smoke.position.set(cx, 1.96, cz);
      smoke.visible = false;
      root.add(smoke);
      smokeNodes.push({ mesh: smoke, phase: i * 0.6 });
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
    let litBlend = candlesLitRef.current ? 1 : 0;
    let blownElapsed = candlesLitRef.current ? 0 : 0.4;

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

      if (!dragRef.current.active) {
        manualYawRef.current +=
          (hoveredRef.current ? 0.14 : 0.34) * dt +
          spinVelocityRef.current * dt;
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

      const isLit = candlesLitRef.current;
      litBlend = THREE.MathUtils.damp(litBlend, isLit ? 1 : 0, 9, dt);

      const flicker =
        0.92 +
        Math.sin(elapsed * 14) * 0.08 +
        Math.cos(elapsed * 23) * 0.05;
      candlePointLight.intensity = litBlend * 5.8 * flicker;

      flameNodes.forEach(({ group, phase }) => {
        if (litBlend < 0.02) {
          group.visible = false;
        } else {
          group.visible = true;
          const sway = Math.sin(elapsed * 8 + phase) * 0.12;
          const stretch =
            0.92 + Math.sin(elapsed * 13 + phase * 2) * 0.14;
          group.rotation.z = sway;
          group.scale.set(litBlend, litBlend * stretch, litBlend);
        }
      });

      if (!isLit) {
        blownElapsed += dt;
        const fade = Math.max(0, 1 - blownElapsed / 4.5);
        smokeMat.opacity = fade * 0.42;
        smokeNodes.forEach(({ mesh, phase }) => {
          if (fade <= 0.01) {
            mesh.visible = false;
          } else {
            mesh.visible = true;
            const rise = (blownElapsed + phase * 0.25) * 0.28;
            mesh.position.y = 1.96 + (rise % 0.75);
            mesh.scale.setScalar(1 + (rise % 0.75) * 1.4);
          }
        });
      } else {
        blownElapsed = 0;
        smokeMat.opacity = 0;
        smokeNodes.forEach(({ mesh }) => {
          mesh.visible = false;
        });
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
    return <BirthdayCakeSvg candlesLit={candlesLit} />;
  }

  return (
    <div className="flex flex-col items-center">
      <div
        role="button"
        tabIndex={0}
        aria-label={
          candlesLit
            ? 'Interactive 3D Birthday Cake — drag to spin or click to blow out the candles'
            : 'Interactive 3D Birthday Cake — drag to spin'
        }
        onPointerEnter={() => {
          hoveredRef.current = true;
        }}
        onPointerLeave={() => {
          hoveredRef.current = false;
          dragRef.current.active = false;
        }}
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
          spinVelocityRef.current = dx * 0.14;
          dragRef.current.lastX = e.clientX;
        }}
        onPointerUp={() => {
          const wasTap = !dragRef.current.moved;
          dragRef.current.active = false;
          if (wasTap && candlesLit && onBlowCandles) {
            onBlowCandles();
          }
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        onKeyDown={(e) => {
          if (
            (e.key === 'Enter' || e.key === ' ') &&
            candlesLit &&
            onBlowCandles
          ) {
            e.preventDefault();
            onBlowCandles();
          }
        }}
        className="w-[260px] h-[230px] sm:w-[320px] sm:h-[265px] cursor-grab active:cursor-grabbing select-none focus-visible:outline-2 focus-visible:outline-[#facc15]"
      >
        <div ref={mountRef} className="w-full h-full pointer-events-none" />
      </div>
      <span className="font-type text-[9.5px] uppercase tracking-[0.16em] text-[#fef08a]/80 mt-1">
        {candlesLit
          ? 'Drag cake stand to spin · Tap flames or button to blow'
          : 'Drag cake stand to inspect · Make a wish sealed'}
      </span>
    </div>
  );
}
