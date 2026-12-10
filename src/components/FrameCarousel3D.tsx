import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../lib/sound';

export interface FrameCarouselItem {
  id: string;
  label: string;
  caption: string;
  tag?: string;
  bg: string;
  imageUrl?: string;
}

interface FrameCarousel3DProps {
  photos: FrameCarouselItem[];
  selectedIdx: number;
  onSelectIdx: (idx: number) => void;
  onOpenLightbox: (idx: number) => void;
  autoSpin: boolean;
  onToggleAutoSpin: () => void;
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

function drawFloralPlaceholder(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  title: string,
  bg: string,
  index: number
) {
  ctx.fillStyle = bg || '#fef3c7';
  ctx.fillRect(0, 0, w, h);

  // Warm paper grain vignette
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.42, 18, w * 0.5, h * 0.5, w * 0.72);
  grad.addColorStop(0, 'rgba(255,254,250,0.45)');
  grad.addColorStop(1, 'rgba(10,10,10,0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Drawn botanical emblem
  const cx = w * 0.5;
  const cy = h * 0.4;
  ctx.save();
  ctx.translate(cx, cy);
  const petals = index % 2 === 0 ? 12 : 8;
  for (let p = 0; p < petals; p++) {
    ctx.save();
    ctx.rotate((p / petals) * Math.PI * 2);
    ctx.fillStyle = index % 2 === 0 ? '#facc15' : '#dc2626';
    ctx.beginPath();
    ctx.ellipse(0, -34, 10, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = index % 2 === 0 ? '#451a03' : '#facc15';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Caption plaque at bottom inside Polaroid photo window
  ctx.fillStyle = '#0a0a0a';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const short = title.replace(/^Frame \d+\s*·\s*/i, '').slice(0, 18);
  ctx.fillText(short, w * 0.5, h * 0.74);

  ctx.fillStyle = '#737373';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`FRAME ${String(index + 1).padStart(2, '0')}`, w * 0.5, h * 0.86);
}

function createFrameTexture(
  photo: FrameCarouselItem,
  index: number,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 340;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawFloralPlaceholder(ctx, w, h, photo.label, photo.bg, index);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;

  if (photo.imageUrl && ctx) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      try {
        const iw = img.naturalWidth || w;
        const ih = img.naturalHeight || h;
        const scale = Math.max(w / iw, h / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
        tex.needsUpdate = true;
      } catch {
        // Keep clean floral fallback if canvas becomes tainted
      }
    };
    img.onerror = () => {
      // Keep placeholder cleanly
    };
    img.src = photo.imageUrl;
  }

  return tex;
}

function createPedestalHaloTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
    grad.addColorStop(0, 'rgba(250, 204, 21, 0.32)');
    grad.addColorStop(0.55, 'rgba(220, 38, 38, 0.14)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function FrameCarousel3D({
  photos,
  selectedIdx,
  onSelectIdx,
  onOpenLightbox,
  autoSpin,
  onToggleAutoSpin,
}: FrameCarousel3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const selectedRef = useRef(selectedIdx);
  selectedRef.current = selectedIdx;
  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;
  const onSelectRef = useRef(onSelectIdx);
  onSelectRef.current = onSelectIdx;
  const onOpenRef = useRef(onOpenLightbox);
  onOpenRef.current = onOpenLightbox;

  const [fallbackActive, setFallbackActive] = useState(false);

  const visiblePhotos = useMemo(() => photos.slice(0, 14), [photos]);
  const photoCount = Math.max(1, visiblePhotos.length);

  // Target carousel yaw driven by selected index + drag offsets
  const targetYawRef = useRef(0);
  const currentYawRef = useRef(0);
  const dragVelRef = useRef(0);
  const lastPropSyncRef = useRef(selectedIdx);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    lastX: number;
    moved: boolean;
  }>({ active: false, startX: 0, lastX: 0, moved: false });

  // Sync target yaw when user changes selectedIdx externally
  useEffect(() => {
    if (lastPropSyncRef.current !== selectedIdx) {
      lastPropSyncRef.current = selectedIdx;
      const step = (Math.PI * 2) / photoCount;
      // Shortest angular path toward -selectedIdx * step
      const desired = -(selectedIdx % photoCount) * step;
      const diff =
        Math.atan2(
          Math.sin(desired - targetYawRef.current),
          Math.cos(desired - targetYawRef.current)
        );
      targetYawRef.current += diff;
    }
  }, [selectedIdx, photoCount]);

  const photoSignature = useMemo(
    () =>
      visiblePhotos
        .map((p) => `${p.id}:${p.imageUrl || ''}:${p.label}:${p.bg}`)
        .join('|'),
    [visiblePhotos]
  );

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
    const camera = new THREE.PerspectiveCamera(36, 1.8, 0.1, 40);
    camera.position.set(0, 1.45, 5.4);
    camera.lookAt(0, 0.92, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [envRT];

    // Studio Lighting: Warm spotlight key + cool hemisphere + golden rim
    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x1c1917, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff6db, 1.55);
    keyLight.position.set(2.8, 5.2, 4.4);
    if (!softwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfacc15, 0.95);
    rimLight.position.set(-3.4, 2.8, -3.2);
    scene.add(rimLight);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // Materials
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x3b1f0e,
      roughness: 0.48,
      metalness: 0.12,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.22,
      metalness: 0.9,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.36,
      metalness: 0.72,
    });
    const framePaperMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffefa,
      roughness: 0.55,
      metalness: 0.02,
      clearcoat: 0.18,
    });
    const backLabelMat = new THREE.MeshStandardMaterial({
      color: 0x262626,
      roughness: 0.7,
    });
    const haloTex = createPedestalHaloTexture();
    const haloMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
    });
    disposables.push(
      walnutMat,
      brassMat,
      darkSteelMat,
      framePaperMat,
      backLabelMat,
      haloTex,
      haloMat
    );

    // 1. Contact halo beneath turntable
    const haloGeo = new THREE.PlaneGeometry(5.8, 5.8);
    haloGeo.rotateX(-Math.PI / 2);
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.position.y = 0.005;
    stageGroup.add(haloMesh);
    disposables.push(haloGeo);

    // 2. Multi-part Darkroom Pedestal & Brass Turntable Base
    const baseGeo = new THREE.CylinderGeometry(2.15, 2.28, 0.12, 48);
    const baseMesh = new THREE.Mesh(baseGeo, darkSteelMat);
    baseMesh.position.y = 0.06;
    baseMesh.receiveShadow = true;
    stageGroup.add(baseMesh);

    const woodDeckGeo = new THREE.CylinderGeometry(1.98, 2.02, 0.07, 48);
    const woodDeck = new THREE.Mesh(woodDeckGeo, walnutMat);
    woodDeck.position.y = 0.145;
    woodDeck.receiveShadow = true;
    stageGroup.add(woodDeck);

    const brassRimGeo = new THREE.TorusGeometry(2.02, 0.032, 12, 56);
    brassRimGeo.rotateX(Math.PI / 2);
    const brassRim = new THREE.Mesh(brassRimGeo, brassMat);
    brassRim.position.y = 0.18;
    stageGroup.add(brassRim);

    const spindleColumnGeo = new THREE.CylinderGeometry(0.11, 0.18, 1.85, 24);
    const spindleColumn = new THREE.Mesh(spindleColumnGeo, darkSteelMat);
    spindleColumn.position.y = 1.05;
    stageGroup.add(spindleColumn);

    const crownRingGeo = new THREE.TorusGeometry(1.95, 0.025, 10, 56);
    crownRingGeo.rotateX(Math.PI / 2);
    const crownRing = new THREE.Mesh(crownRingGeo, brassMat);
    crownRing.position.y = 1.72;
    stageGroup.add(crownRing);

    const finialGeo = new THREE.SphereGeometry(0.14, 20, 20);
    const finial = new THREE.Mesh(finialGeo, brassMat);
    finial.position.y = 2.02;
    stageGroup.add(finial);
    disposables.push(
      baseGeo,
      woodDeckGeo,
      brassRimGeo,
      spindleColumnGeo,
      crownRingGeo,
      finialGeo
    );

    // 3. Orbiting Frame Carousel Ring
    const carouselGroup = new THREE.Group();
    stageGroup.add(carouselGroup);

    const frameBoxGeo = new THREE.BoxGeometry(0.84, 1.12, 0.045);
    const photoPlaneGeo = new THREE.PlaneGeometry(0.74, 0.94);
    const clipGeo = new THREE.BoxGeometry(0.16, 0.08, 0.065);
    const spokeGeo = new THREE.CylinderGeometry(0.014, 0.014, 1.95, 8);
    spokeGeo.rotateZ(Math.PI / 2);
    disposables.push(frameBoxGeo, photoPlaneGeo, clipGeo, spokeGeo);

    const radius = photoCount > 8 ? 2.05 : 1.78;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const frameHitMeshes: THREE.Mesh[] = [];
    const frameGroups: THREE.Group[] = [];

    visiblePhotos.forEach((photo, idx) => {
      const angle = (idx / photoCount) * Math.PI * 2;
      const frameRoot = new THREE.Group();
      frameRoot.position.set(
        Math.sin(angle) * radius,
        1.04,
        Math.cos(angle) * radius
      );
      frameRoot.rotation.y = angle;
      carouselGroup.add(frameRoot);
      frameGroups.push(frameRoot);

      // Brass radial spoke connecting hub to frame
      const spoke = new THREE.Mesh(spokeGeo, brassMat);
      spoke.position.set(-Math.sin(angle) * (radius * 0.5), 0.68, -Math.cos(angle) * (radius * 0.5));
      spoke.rotation.y = -angle + Math.PI / 2;
      // Attach directly to carouselGroup for clean radial alignment
      const spokeHolder = new THREE.Group();
      spokeHolder.rotation.y = angle;
      const spokeArm = new THREE.Mesh(spokeGeo, brassMat);
      spokeArm.rotation.y = Math.PI / 2;
      spokeArm.position.set(0, 1.72, radius * 0.5);
      spokeHolder.add(spokeArm);
      carouselGroup.add(spokeHolder);
      // Avoid unused spoke mesh
      spoke.visible = false;

      // Physical Polaroid card body
      const cardMesh = new THREE.Mesh(frameBoxGeo, framePaperMat);
      cardMesh.castShadow = true;
      cardMesh.receiveShadow = true;
      frameRoot.add(cardMesh);

      // Front printed photo face
      const tex = createFrameTexture(photo, idx, maxAniso);
      const photoMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.42,
        metalness: 0.04,
      });
      disposables.push(tex, photoMat);

      const photoMesh = new THREE.Mesh(photoPlaneGeo, photoMat);
      photoMesh.position.set(0, 0.035, 0.024);
      photoMesh.userData = { frameIdx: idx };
      frameRoot.add(photoMesh);
      frameHitMeshes.push(photoMesh);

      // Back face dark matte backing so orbiting behind still looks crafted
      const backMesh = new THREE.Mesh(photoPlaneGeo, backLabelMat);
      backMesh.position.set(0, 0.035, -0.024);
      backMesh.rotation.y = Math.PI;
      frameRoot.add(backMesh);

      // Brass hanger clasp on top
      const clip = new THREE.Mesh(clipGeo, brassMat);
      clip.position.set(0, 0.58, 0);
      frameRoot.add(clip);
    });

    // Raycaster for crisp frame selection / opening
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const handleCanvasTap = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(frameHitMeshes, false);
      if (hits.length > 0) {
        const hitIdx = hits[0].object.userData?.frameIdx;
        if (typeof hitIdx === 'number') {
          soundEngine.playPaperTap();
          if (hitIdx === selectedRef.current) {
            onOpenRef.current(hitIdx);
          } else {
            lastPropSyncRef.current = hitIdx;
            const step = (Math.PI * 2) / photoCount;
            const desired = -hitIdx * step;
            const diff = Math.atan2(
              Math.sin(desired - targetYawRef.current),
              Math.cos(desired - targetYawRef.current)
            );
            targetYawRef.current += diff;
            onSelectRef.current(hitIdx);
          }
          return;
        }
      }
      // Fallback: open currently featured frame
      soundEngine.playPaperTap();
      onOpenRef.current(selectedRef.current);
    };

    const onPointerUpInternal = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const wasTap = !dragRef.current.moved;
      dragRef.current.active = false;
      if (wasTap) {
        handleCanvasTap(e.clientX, e.clientY);
      }
    };
    window.addEventListener('pointerup', onPointerUpInternal);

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
        if (Math.abs(dragVelRef.current) > 0.004) {
          targetYawRef.current += dragVelRef.current * dt;
          dragVelRef.current = THREE.MathUtils.damp(dragVelRef.current, 0, 4.5, dt);
        } else if (autoSpinRef.current && !reducedMotion) {
          targetYawRef.current -= dt * 0.32;
        }
      }

      currentYawRef.current = THREE.MathUtils.damp(
        currentYawRef.current,
        targetYawRef.current,
        8,
        dt
      );
      carouselGroup.rotation.y = currentYawRef.current;

      // Determine front-most frame when free-spinning / dragging so HUD stays synced
      const step = (Math.PI * 2) / photoCount;
      const normIdx =
        ((Math.round(-currentYawRef.current / step) % photoCount) + photoCount) %
        photoCount;
      if (
        (dragRef.current.active || Math.abs(dragVelRef.current) > 0.04 || autoSpinRef.current) &&
        normIdx !== selectedRef.current
      ) {
        lastPropSyncRef.current = normIdx;
        onSelectRef.current(normIdx);
      }

      // Highlight front frame subtly with gentle lift + brass tilt
      for (let i = 0; i < frameGroups.length; i++) {
        const fg = frameGroups[i];
        const isSel = i === selectedRef.current;
        const targetY = isSel ? 1.15 : 1.0 + Math.sin(elapsed * 1.4 + i) * 0.025;
        fg.position.y = THREE.MathUtils.damp(fg.position.y, targetY, 7, dt);
        const targetScale = isSel ? 1.16 : 0.96;
        fg.scale.x = THREE.MathUtils.damp(fg.scale.x, targetScale, 7, dt);
        fg.scale.y = fg.scale.x;
        fg.scale.z = fg.scale.x;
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
      window.removeEventListener('pointerup', onPointerUpInternal);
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
  }, [photoCount, photoSignature]);

  const activePhoto = visiblePhotos[selectedIdx % photoCount] ?? visiblePhotos[0];

  if (fallbackActive || !activePhoto) {
    return null;
  }

  return (
    <div className="w-full border-2 border-[#0a0a0a] bg-[#0d0b09]">
      {/* Interactive 3D Stage */}
      <div
        role="region"
        aria-label="3D rotating frame carousel — drag to spin or tap front frame to inspect"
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
          targetYawRef.current += dx * 0.011;
          dragVelRef.current = dx * 0.22;
          dragRef.current.lastX = e.clientX;
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        style={{ touchAction: 'none' }}
        className="relative w-full h-[270px] sm:h-[340px] cursor-grab active:cursor-grabbing select-none overflow-hidden"
      >
        <div ref={mountRef} className="w-full h-full pointer-events-none" />
      </div>

      {/* Zero-gap Docked Stage Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-12 border-t-2 border-[#0a0a0a] bg-[#181614]">
        <div className="sm:col-span-5 px-3.5 py-2.5 flex items-center justify-between gap-2 border-b sm:border-b-0 sm:border-r border-white/10">
          <div className="min-w-0">
            <span className="font-type text-[9.5px] uppercase tracking-[0.16em] text-[#facc15] block">
              3D Carousel · Drag or tap front card
            </span>
            <p className="font-hand font-bold text-xl leading-tight text-[#fffefa] truncate">
              {activePhoto.label.replace(/^Frame \d+\s*·\s*/i, '')}
            </p>
          </div>
          <span className="font-type text-[11px] font-bold text-[#facc15] tabular-nums shrink-0">
            {String((selectedIdx % photoCount) + 1).padStart(2, '0')}/
            {String(photoCount).padStart(2, '0')}
          </span>
        </div>

        <div className="sm:col-span-7 flex flex-wrap items-stretch">
          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              const prev = (selectedIdx - 1 + photoCount) % photoCount;
              onSelectIdx(prev);
            }}
            className="flex-1 min-w-[78px] bg-[#181614] hover:bg-[#262320] text-[#fffefa] font-type text-[11px] font-bold uppercase tracking-wider px-3 py-2.5 border-r border-white/10 cursor-pointer min-h-[42px]"
          >
            ← Prev
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              onToggleAutoSpin();
            }}
            className={`flex-1 min-w-[100px] font-type text-[11px] font-bold uppercase tracking-wider px-3 py-2.5 border-r border-white/10 cursor-pointer min-h-[42px] ${
              autoSpin
                ? 'bg-[#2a2211] text-[#facc15]'
                : 'bg-[#181614] text-[#d4d4d4] hover:bg-[#262320]'
            }`}
          >
            {autoSpin ? '⟳ Auto-Spin: ON' : '❚❚ Spin Paused'}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              onOpenLightbox(selectedIdx % photoCount);
            }}
            className="flex-1 min-w-[108px] bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] font-type text-[11px] font-bold uppercase tracking-wider px-3 py-2.5 border-r border-[#0a0a0a] cursor-pointer min-h-[42px]"
          >
            Open Frame ↗
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              const next = (selectedIdx + 1) % photoCount;
              onSelectIdx(next);
            }}
            className="flex-1 min-w-[78px] bg-[#181614] hover:bg-[#262320] text-[#fffefa] font-type text-[11px] font-bold uppercase tracking-wider px-3 py-2.5 cursor-pointer min-h-[42px]"
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}
