import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../lib/sound';

interface HeroCinemaClapper3DProps {
  recipientName: string;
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

function createSlateTexture(recipientName: string, maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#121110';
    ctx.fillRect(0, 0, w, h);

    // Chalk ruled frame
    ctx.strokeStyle = 'rgba(255, 254, 250, 0.82)';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 96);
    ctx.lineTo(w - 18, 96);
    ctx.moveTo(18, 196);
    ctx.lineTo(w - 18, 196);
    ctx.moveTo(18, 286);
    ctx.lineTo(w - 18, 286);
    ctx.moveTo(256, 96);
    ctx.lineTo(256, 196);
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TABLE NO. 27 · BIRTHDAY FILM', w / 2, 66);

    ctx.fillStyle = '#a3a3a3';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('PROD.', 36, 126);
    ctx.fillText('TAKE', 274, 126);

    ctx.fillStyle = '#fffefa';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText('REEL 01', 36, 172);
    ctx.fillStyle = '#facc15';
    ctx.fillText('27 / 27', 274, 172);

    ctx.fillStyle = '#a3a3a3';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('STARRING', 36, 224);

    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText((recipientName || 'YOU').slice(0, 18), 36, 268);

    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 19px monospace';
    ctx.fillText('TAP SLATE TO CLAP · DRAG TO ORBIT', 36, 336);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createStripedArmTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, w, h);
    for (let x = -64; x < w + 64; x += 64) {
      ctx.fillStyle = (Math.floor(x / 64) % 2 === 0) ? '#facc15' : '#fffefa';
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 28, 0);
      ctx.lineTo(x + 58, 0);
      ctx.lineTo(x + 30, h);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function HeroCinemaClapper3D({ recipientName }: HeroCinemaClapper3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [clapCount, setClapCount] = useState(0);
  const [fallbackActive, setFallbackActive] = useState(false);

  const manualYawRef = useRef(-0.22);
  const spinVelRef = useRef(0);
  const clapImpulseRef = useRef(0);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    lastX: number;
    moved: boolean;
  }>({ active: false, startX: 0, lastX: 0, moved: false });

  const triggerClap = () => {
    soundEngine.playPaperTap();
    window.setTimeout(() => soundEngine.playCatchNote(4), 60);
    clapImpulseRef.current = 1;
    setClapCount((c) => c + 1);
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
    const camera = new THREE.PerspectiveCamera(35, 1.5, 0.1, 35);
    camera.position.set(0, 0.95, 4.4);
    camera.lookAt(0, 0.65, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [envRT];

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x2a0d0d, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff6db, 1.6);
    keyLight.position.set(2.6, 4.2, 3.8);
    if (!softwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfacc15, 0.95);
    rimLight.position.set(-3, 2, -2.6);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const slateTex = createSlateTexture(recipientName, maxAniso);
    const armTex = createStripedArmTexture(maxAniso);
    disposables.push(slateTex, armTex);

    const matteBlackMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      roughness: 0.65,
      metalness: 0.15,
    });
    const slateFaceMat = new THREE.MeshStandardMaterial({
      map: slateTex,
      roughness: 0.72,
      metalness: 0.04,
    });
    const armStripMat = new THREE.MeshStandardMaterial({
      map: armTex,
      roughness: 0.45,
      metalness: 0.12,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.2,
      metalness: 0.9,
    });
    const filmStripMat = new THREE.MeshPhysicalMaterial({
      color: 0x1c1917,
      roughness: 0.3,
      metalness: 0.4,
      clearcoat: 0.6,
    });
    disposables.push(
      matteBlackMat,
      slateFaceMat,
      armStripMat,
      brassMat,
      filmStripMat
    );

    const root = new THREE.Group();
    scene.add(root);

    // 1. Clapperboard Slate Body
    const boardGeo = new THREE.BoxGeometry(2.15, 1.48, 0.11);
    const boardMesh = new THREE.Mesh(boardGeo, matteBlackMat);
    boardMesh.position.set(0, 0.62, 0);
    boardMesh.castShadow = true;
    root.add(boardMesh);

    const faceGeo = new THREE.PlaneGeometry(2.04, 1.38);
    const frontFace = new THREE.Mesh(faceGeo, slateFaceMat);
    frontFace.position.set(0, 0.62, 0.058);
    root.add(frontFace);

    const backFace = new THREE.Mesh(faceGeo, slateFaceMat);
    backFace.position.set(0, 0.62, -0.058);
    backFace.rotation.y = Math.PI;
    root.add(backFace);

    // Lower striped lip of the clapperboard
    const fixedBarGeo = new THREE.BoxGeometry(2.15, 0.2, 0.12);
    const fixedBar = new THREE.Mesh(fixedBarGeo, armStripMat);
    fixedBar.position.set(0, 1.44, 0);
    root.add(fixedBar);

    // Brass corner hinge plate + pivot pin
    const hingeGeo = new THREE.BoxGeometry(0.28, 0.34, 0.16);
    const hingePlate = new THREE.Mesh(hingeGeo, brassMat);
    hingePlate.position.set(-0.96, 1.46, 0);
    root.add(hingePlate);

    const pinGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.2, 16);
    pinGeo.rotateX(Math.PI / 2);
    const pinMesh = new THREE.Mesh(pinGeo, brassMat);
    pinMesh.position.set(-0.96, 1.56, 0);
    root.add(pinMesh);

    // 2. Articulated Upper Clapper Arm (hinged at left end)
    const armPivot = new THREE.Group();
    armPivot.position.set(-0.96, 1.56, 0);
    root.add(armPivot);

    const armBarGeo = new THREE.BoxGeometry(2.15, 0.2, 0.12);
    const armBar = new THREE.Mesh(armBarGeo, armStripMat);
    armBar.position.set(0.96, 0.1, 0);
    armBar.castShadow = true;
    armPivot.add(armBar);

    disposables.push(
      boardGeo,
      faceGeo,
      fixedBarGeo,
      hingeGeo,
      pinGeo,
      armBarGeo
    );

    // 3. Dual Spinning 35mm Brass Cinema Film Reels behind the slate
    const buildFilmReel = (xPos: number, yPos: number, zPos: number, radius: number) => {
      const reelGroup = new THREE.Group();
      reelGroup.position.set(xPos, yPos, zPos);

      const flangeGeo = new THREE.TorusGeometry(radius, 0.032, 10, 36);
      const frontFlange = new THREE.Mesh(flangeGeo, brassMat);
      frontFlange.position.z = 0.06;
      reelGroup.add(frontFlange);

      const backFlange = new THREE.Mesh(flangeGeo, brassMat);
      backFlange.position.z = -0.06;
      reelGroup.add(backFlange);

      const spoolGeo = new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, 0.1, 24);
      spoolGeo.rotateX(Math.PI / 2);
      const spool = new THREE.Mesh(spoolGeo, filmStripMat);
      reelGroup.add(spool);

      const hubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.16, 16);
      hubGeo.rotateX(Math.PI / 2);
      const hub = new THREE.Mesh(hubGeo, brassMat);
      reelGroup.add(hub);

      const spokeGeo = new THREE.BoxGeometry(radius * 1.9, 0.045, 0.02);
      for (let s = 0; s < 3; s++) {
        const sp = new THREE.Mesh(spokeGeo, brassMat);
        sp.rotation.z = (s * Math.PI) / 3;
        sp.position.z = 0.065;
        reelGroup.add(sp);
      }

      disposables.push(flangeGeo, spoolGeo, hubGeo, spokeGeo);
      root.add(reelGroup);
      return reelGroup;
    };

    const leftReel = buildFilmReel(-1.12, 0.85, -0.45, 0.56);
    const rightReel = buildFilmReel(1.16, 0.92, -0.45, 0.48);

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

      const idleSway = reducedMotion ? 0 : Math.sin(elapsed * 0.9) * 0.11;
      root.rotation.y = THREE.MathUtils.damp(
        root.rotation.y,
        manualYawRef.current + idleSway,
        8,
        dt
      );
      root.position.y = reducedMotion ? 0 : Math.sin(elapsed * 1.35) * 0.035;

      // Animate clap impulse (snaps shut fast, rebounds back open gently)
      if (clapImpulseRef.current > 0.001) {
        clapImpulseRef.current = Math.max(0, clapImpulseRef.current - dt * 1.65);
      }
      const clp = clapImpulseRef.current;
      // Curve: open rest 0.34 rad -> snaps to 0.0 -> rebounds back to 0.34
      const targetArmAngle =
        clp > 0.65
          ? 0.0
          : clp > 0.35
            ? 0.09 * Math.sin(((clp - 0.35) / 0.3) * Math.PI)
            : 0.32 * (1 - clp / 0.35) + (reducedMotion ? 0 : Math.sin(elapsed * 1.6) * 0.04);

      armPivot.rotation.z = THREE.MathUtils.damp(
        armPivot.rotation.z,
        targetArmAngle,
        22,
        dt
      );

      // Rotate 35mm cinema reels continuously (faster right after clapper snaps)
      if (!reducedMotion) {
        const reelBoost = 1 + clp * 3.5;
        leftReel.rotation.z -= dt * 0.9 * reelBoost;
        rightReel.rotation.z -= dt * 1.15 * reelBoost;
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
  }, [recipientName]);

  if (fallbackActive) {
    return null;
  }

  return (
    <div className="flex flex-col items-center">
      <div
        role="button"
        tabIndex={0}
        aria-label="3D Birthday Film Clapperboard — drag to rotate or tap to clap"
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
            triggerClap();
          }
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerClap();
          }
        }}
        style={{ touchAction: 'none' }}
        className="w-[260px] h-[175px] sm:w-[320px] sm:h-[210px] cursor-grab active:cursor-grabbing select-none focus-visible:outline-2 focus-visible:outline-[#facc15]"
      >
        <div ref={mountRef} className="w-full h-full pointer-events-none" />
      </div>
      <span className="font-type text-[10px] uppercase tracking-[0.16em] text-[#fef08a]/90">
        {clapCount > 0
          ? `🎬 Take ${clapCount} Rolling · Drag to spin`
          : '3D Cinema Slate · Tap to clap or drag to orbit'}
      </span>
    </div>
  );
}
