import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * BeeParticleMorph - Real Three.js morph-target 3D sculpture morphing between
 * the BizzyQCU Bee and "#1" typography.
 *
 * Uses SphereGeometry(1, 96, 64) base topology, L8-norm rounded-cube targets
 * with analytical gradient normals, MeshPhysicalMaterial (clearcoat 1 + light iridescence),
 * RoomEnvironment lighting, ACESFilmicToneMapping, and a soft contact shadow plane.
 */
export default function BeeParticleMorph({ className = '' }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0, 4.6);

    // RoomEnvironment studio lighting
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Build 8 sub-spheres from SphereGeometry(1, 96, 64) so every part of the Bee (state 0)
    // and every L8 rounded-cube bar of "#1" (state 1) shares a closed, seam-free topology.
    const PART_COUNT = 8;
    const templateSphere = new THREE.SphereGeometry(1, 96, 64);
    const tplPos = templateSphere.attributes.position;
    const tplIndex = templateSphere.index;
    const vertsPerPart = tplPos.count;
    const indicesPerPart = tplIndex.count;
    const totalVerts = vertsPerPart * PART_COUNT;
    const totalIndices = indicesPerPart * PART_COUNT;

    const basePositions = new Float32Array(totalVerts * 3);
    const baseNormals = new Float32Array(totalVerts * 3);
    const targetPositions = new Float32Array(totalVerts * 3);
    const targetNormals = new Float32Array(totalVerts * 3);
    const mergedIndices = new Uint32Array(totalIndices);

    const rotateXY = (x, y, angle) => {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      return [x * c - y * s, x * s + y * c];
    };

    // Analytic 3D Bee part surface mapping P(ux, uy, uz) for unit sphere point (ux, uy, uz)
    const evalBeePart = (partIdx, ux, uy, uz) => {
      switch (partIdx) {
        case 0: {
          // Upper-left wing (airfoil lobe)
          const taperY = 1.0 - 0.22 * ux;
          const camberZ = 0.045 * (1.0 - ux * ux);
          const lx = ux * 0.54;
          const ly = uy * 0.28 * taperY;
          const lz = uz * 0.115 + camberZ;
          const [rx, ry] = rotateXY(lx, ly, -0.60);
          return [rx - 0.56, ry + 0.39, lz + 0.09];
        }
        case 1: {
          // Lower-left wing
          const taperY = 1.0 - 0.16 * ux;
          const lx = ux * 0.30;
          const ly = uy * 0.14 * taperY;
          const lz = uz * 0.095;
          const [rx, ry] = rotateXY(lx, ly, 0.18);
          return [rx - 0.53, ry - 0.02, lz - 0.04];
        }
        case 2: {
          // Left antenna stem (curved 3D capsule along quadratic arc)
          const s = (uy + 1.0) * 0.5;
          const omt = 1.0 - s;
          const bx = omt * omt * -0.14 + 2.0 * omt * s * -0.20 + s * s * -0.35;
          const by = omt * omt * 0.56 + 2.0 * omt * s * 0.83 + s * s * 0.94;
          const bz = omt * omt * 0.04 + 2.0 * omt * s * 0.07 + s * s * 0.08;
          const [ox, oy] = rotateXY(ux * 0.046, uy * 0.032, 0.45);
          return [bx + ox, by + oy, bz + uz * 0.046];
        }
        case 3: {
          // Left antenna club tip
          const [rx, ry] = rotateXY(ux * 0.105, uy * 0.068, -0.55);
          return [rx - 0.36, ry + 0.96, uz * 0.072 + 0.08];
        }
        case 4: {
          // Right antenna stem (curved 3D capsule along quadratic arc)
          const s = (uy + 1.0) * 0.5;
          const omt = 1.0 - s;
          const bx = omt * omt * 0.35 + 2.0 * omt * s * 0.39 + s * s * 0.53;
          const by = omt * omt * 0.65 + 2.0 * omt * s * 0.83 + s * s * 0.92;
          const bz = omt * omt * 0.04 + 2.0 * omt * s * 0.07 + s * s * 0.08;
          const [ox, oy] = rotateXY(ux * 0.046, uy * 0.032, -0.42);
          return [bx + ox, by + oy, bz + uz * 0.046];
        }
        case 5: {
          // Right antenna club tip
          const [rx, ry] = rotateXY(ux * 0.105, uy * 0.068, 0.45);
          return [rx + 0.54, ry + 0.93, uz * 0.072 + 0.08];
        }
        case 6: {
          // Plump Head & Thorax
          const [rx, ry] = rotateXY(ux * 0.54, uy * 0.45, -0.08);
          return [rx + 0.35, ry + 0.28, uz * 0.39];
        }
        case 7:
        default: {
          // Tapered Abdomen curving to stinger point
          const taper = 0.72 + 0.33 * uy - 0.10 * uy * uy;
          const curveX = 0.065 * (uy * uy - 0.3);
          const lx = ux * 0.44 * taper + curveX;
          const ly = uy * 0.53;
          const lz = uz * 0.35 * taper;
          const [rx, ry] = rotateXY(lx, ly, 0.18);
          return [rx - 0.02, ry - 0.51, lz - 0.01];
        }
      }
    };

    // Analytical Jacobian cofactor normal for any smooth 3D map P(ux, uy, uz) on the unit sphere
    const evalBeeNormal = (partIdx, ux, uy, uz) => {
      const eps = 1e-4;
      const ppx = evalBeePart(partIdx, ux + eps, uy, uz);
      const pmx = evalBeePart(partIdx, ux - eps, uy, uz);
      const ppy = evalBeePart(partIdx, ux, uy + eps, uz);
      const pmy = evalBeePart(partIdx, ux, uy - eps, uz);
      const ppz = evalBeePart(partIdx, ux, uy, uz + eps);
      const pmz = evalBeePart(partIdx, ux, uy, uz - eps);

      const jxx = (ppx[0] - pmx[0]) / (2 * eps);
      const jxy = (ppx[1] - pmx[1]) / (2 * eps);
      const jxz = (ppx[2] - pmx[2]) / (2 * eps);

      const jyx = (ppy[0] - pmy[0]) / (2 * eps);
      const jyy = (ppy[1] - pmy[1]) / (2 * eps);
      const jyz = (ppy[2] - pmy[2]) / (2 * eps);

      const jzx = (ppz[0] - pmz[0]) / (2 * eps);
      const jzy = (ppz[1] - pmz[1]) / (2 * eps);
      const jzz = (ppz[2] - pmz[2]) / (2 * eps);

      // Cofactor columns C_x = J_y x J_z, C_y = J_z x J_x, C_z = J_x x J_y
      const cxx = jyy * jzz - jyz * jzy;
      const cxy = jyz * jzx - jyx * jzz;
      const cxz = jyx * jzy - jyy * jzx;

      const cyx = jzy * jxz - jzz * jxy;
      const cyy = jzz * jxx - jzx * jxz;
      const cyz = jzx * jxy - jzy * jxx;

      const czx = jxy * jyz - jxz * jyy;
      const czy = jxz * jyx - jxx * jyz;
      const czz = jxx * jyy - jxy * jyx;

      const nx = cxx * ux + cyx * uy + czx * uz;
      const ny = cxy * ux + cyy * uy + czy * uz;
      const nz = cxz * ux + cyz * uy + czz * uz;
      const len = Math.hypot(nx, ny, nz) || 1;
      return [nx / len, ny / len, nz / len];
    };

    // 8 L8-norm rounded-cube bars forming "#1" (state 1), spatially paired with the 8 Bee parts
    const HASH_ONE_BARS = [
      // '#' Left slanted vertical bar (from Upper-left wing)
      { tx: -0.66, ty: 0.0, tz: 0.025, sx: 0.135, sy: 0.72, sz: 0.21, angle: -0.13 },
      // '#' Lower horizontal bar (from Lower-left wing)
      { tx: -0.48, ty: -0.23, tz: -0.025, sx: 0.52, sy: 0.13, sz: 0.19, angle: 0.0 },
      // '#' Upper horizontal bar (from Left antenna stem)
      { tx: -0.44, ty: 0.23, tz: -0.025, sx: 0.52, sy: 0.13, sz: 0.19, angle: 0.0 },
      // '#' Right slanted vertical bar (from Left antenna tip)
      { tx: -0.25, ty: 0.0, tz: 0.025, sx: 0.135, sy: 0.72, sz: 0.21, angle: -0.13 },
      // '1' Angled top flag serif (from Right antenna stem)
      { tx: 0.34, ty: 0.54, tz: 0.015, sx: 0.25, sy: 0.135, sz: 0.21, angle: 0.50 },
      // '1' Upper vertical stem (from Right antenna tip)
      { tx: 0.52, ty: 0.22, tz: 0.0, sx: 0.165, sy: 0.52, sz: 0.23, angle: 0.0 },
      // '1' Lower vertical stem (from Head & Thorax)
      { tx: 0.52, ty: -0.22, tz: 0.0, sx: 0.165, sy: 0.52, sz: 0.23, angle: 0.0 },
      // '1' Bottom horizontal base serif (from Tapered Abdomen)
      { tx: 0.52, ty: -0.67, tz: 0.015, sx: 0.44, sy: 0.135, sz: 0.22, angle: 0.0 },
    ];

    for (let p = 0; p < PART_COUNT; p++) {
      const vOffset = p * vertsPerPart;
      const iOffset = p * indicesPerPart;
      const bar = HASH_ONE_BARS[p];

      for (let i = 0; i < indicesPerPart; i++) {
        mergedIndices[iOffset + i] = tplIndex.getX(i) + vOffset;
      }

      for (let i = 0; i < vertsPerPart; i++) {
        const ux = tplPos.getX(i);
        const uy = tplPos.getY(i);
        const uz = tplPos.getZ(i);
        const outIdx = (vOffset + i) * 3;

        // Base geometry (State 0: Bee)
        const [bx, by, bz] = evalBeePart(p, ux, uy, uz);
        const [bnx, bny, bnz] = evalBeeNormal(p, ux, uy, uz);
        basePositions[outIdx] = bx;
        basePositions[outIdx + 1] = by;
        basePositions[outIdx + 2] = bz;
        baseNormals[outIdx] = bnx;
        baseNormals[outIdx + 1] = bny;
        baseNormals[outIdx + 2] = bnz;

        // Morph Target 0 (State 1: "#1" rounded-cube bars via L8 norm)
        // n = (|x|^8 + |y|^8 + |z|^8)^(1/8), target = v / n * 0.92
        const ax = Math.abs(ux);
        const ay = Math.abs(uy);
        const az = Math.abs(uz);
        const ax2 = ax * ax, ax4 = ax2 * ax2, ax8 = ax4 * ax4;
        const ay2 = ay * ay, ay4 = ay2 * ay2, ay8 = ay4 * ay4;
        const az2 = az * az, az4 = az2 * az2, az8 = az4 * az4;
        const n = Math.pow(ax8 + ay8 + az8, 0.125) || 1;

        const rcx = (ux / n) * 0.92 * bar.sx;
        const rcy = (uy / n) * 0.92 * bar.sy;
        const rcz = (uz / n) * 0.92 * bar.sz;
        const [tx, ty] = rotateXY(rcx, rcy, bar.angle);

        targetPositions[outIdx] = tx + bar.tx;
        targetPositions[outIdx + 1] = ty + bar.ty;
        targetPositions[outIdx + 2] = rcz + bar.tz;

        // Analytical L8 gradient normal: (sign(x)*|x/n|^7, same for y and z), transformed by inverse scale & rotation
        const gx = (Math.sign(ux) * Math.pow(ax / n, 7)) / bar.sx;
        const gy = (Math.sign(uy) * Math.pow(ay / n, 7)) / bar.sy;
        const gz = (Math.sign(uz) * Math.pow(az / n, 7)) / bar.sz;
        const [rgx, rgy] = rotateXY(gx, gy, bar.angle);
        const gLen = Math.hypot(rgx, rgy, gz) || 1;

        targetNormals[outIdx] = rgx / gLen;
        targetNormals[outIdx + 1] = rgy / gLen;
        targetNormals[outIdx + 2] = gz / gLen;
      }
    }

    templateSphere.dispose();

    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(new THREE.BufferAttribute(mergedIndices, 1));
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(basePositions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(baseNormals, 3));

    // Assign morphAttributes BEFORE creating the Mesh
    geometry.morphAttributes.position = [new THREE.Float32BufferAttribute(targetPositions, 3)];
    geometry.morphAttributes.normal = [new THREE.Float32BufferAttribute(targetNormals, 3)];

    const isDarkTheme = () =>
      document.documentElement.classList.contains('dark') ||
      document.documentElement.getAttribute('data-theme') === 'dark' ||
      Boolean(container.closest('.dark'));

    // Physical clearcoat material with light iridescence (accent blue in light mode, gold in dark mode)
    const material = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x0284c7),
      metalness: 0.18,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      iridescence: 0.34,
      iridescenceIOR: 1.3,
      iridescenceThicknessRange: [100, 400],
      envMapIntensity: 1.25,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.morphTargetInfluences[0] = 0;
    scene.add(mesh);

    // Contact shadow plane beneath the floating mesh
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sctx = shadowCanvas.getContext('2d');
    const grad = sctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(2, 32, 71, 0.36)');
    grad.addColorStop(0.5, 'rgba(2, 32, 71, 0.14)');
    grad.addColorStop(1, 'rgba(2, 32, 71, 0.0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 256, 256);

    const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
    const shadowGeo = new THREE.PlaneGeometry(2.6, 1.35);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.05;
    scene.add(shadowPlane);

    const applyTheme = (dark) => {
      if (dark) {
        // Rich metallic gold in dark mode
        material.color.setHex(0xf59e0b);
        material.attenuationColor = new THREE.Color(0xfbbf24);
        material.metalness = 0.36;
        material.roughness = 0.16;
        material.envMapIntensity = 1.35;
        shadowMat.opacity = 0.95;
      } else {
        // BizzyQCU accent blue in light mode
        material.color.setHex(0x0284c7);
        material.attenuationColor = new THREE.Color(0x38bdf8);
        material.metalness = 0.16;
        material.roughness = 0.18;
        material.envMapIntensity = 1.25;
        shadowMat.opacity = 0.78;
      }
      material.needsUpdate = true;
    };

    applyTheme(isDarkTheme());

    const handleResize = () => {
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 320;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    handleResize();

    let isOffscreen = false;
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      isOffscreen = !entry.isIntersecting;
    });
    intersectionObserver.observe(container);

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let isReducedMotion = reducedMotionQuery.matches;
    const onReducedMotionChange = (e) => {
      isReducedMotion = e.matches;
    };
    reducedMotionQuery.addEventListener('change', onReducedMotionChange);

    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;

    const onPointerMove = (e) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    // 6.0s loop with smoothstep easing:
    // Hold Bee (1.6s) -> Morph to "#1" (1.4s) -> Hold "#1" (1.6s) -> Morph back to Bee (1.4s)
    const LOOP_DURATION = 6.0;
    const MORPH_DURATION = 1.4;
    const HOLD_DURATION = (LOOP_DURATION - MORPH_DURATION * 2) / 2; // 1.6s

    const smoothstep = (t) => {
      const c = Math.min(1, Math.max(0, t));
      return c * c * (3 - 2 * c);
    };

    const getMorphInfluence = (timeSec) => {
      const t = ((timeSec % LOOP_DURATION) + LOOP_DURATION) % LOOP_DURATION;
      if (t < HOLD_DURATION) {
        return 0;
      }
      if (t < HOLD_DURATION + MORPH_DURATION) {
        return smoothstep((t - HOLD_DURATION) / MORPH_DURATION);
      }
      if (t < HOLD_DURATION * 2 + MORPH_DURATION) {
        return 1;
      }
      return 1 - smoothstep((t - (HOLD_DURATION * 2 + MORPH_DURATION)) / MORPH_DURATION);
    };

    let globalTime = 0;
    let timeOffset = 0;

    const onPointerDown = () => {
      const t = ((globalTime + timeOffset) % LOOP_DURATION + LOOP_DURATION) % LOOP_DURATION;
      if (t < HOLD_DURATION) {
        timeOffset += HOLD_DURATION - t;
      } else if (t >= HOLD_DURATION + MORPH_DURATION && t < HOLD_DURATION * 2 + MORPH_DURATION) {
        timeOffset += HOLD_DURATION * 2 + MORPH_DURATION - t;
      }
    };
    container.addEventListener('pointerdown', onPointerDown);

    const onThemeChange = (e) => {
      const dark = typeof e?.detail === 'string' ? e.detail === 'dark' : isDarkTheme();
      applyTheme(dark);
      renderer.render(scene, camera);
    };
    window.addEventListener('bizzyqcu-theme-change', onThemeChange);
    window.addEventListener('bizzyqcu-auth-theme', onThemeChange);

    const themeObserver = new MutationObserver(() => {
      applyTheme(isDarkTheme());
      renderer.render(scene, camera);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });

    let lastTime = performance.now();
    let initialFrameDrawn = false;
    let rafId = 0;

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);

      if (isOffscreen || (isReducedMotion && initialFrameDrawn)) {
        lastTime = now;
        return;
      }
      initialFrameDrawn = true;

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      globalTime += dt;

      smoothX += (pointerX - smoothX) * 0.06;
      smoothY += (pointerY - smoothY) * 0.06;

      if (isReducedMotion) {
        // Hold the base shape under prefers-reduced-motion
        mesh.morphTargetInfluences[0] = 0;
        mesh.position.y = 0.16;
        mesh.rotation.set(0, 0, 0);
      } else {
        const influence = getMorphInfluence(globalTime + timeOffset);
        mesh.morphTargetInfluences[0] = influence;

        // Floating bob + continuous 3D swing rotation + pointer easing
        const floatY = Math.sin(globalTime * 1.6) * 0.08;
        mesh.position.y = 0.16 + floatY;

        mesh.rotation.y = Math.sin(globalTime * 0.75) * 0.42 + smoothX * 0.45;
        mesh.rotation.x = Math.cos(globalTime * 0.55) * 0.12 + smoothY * 0.26;
        mesh.rotation.z = Math.sin(globalTime * 0.5) * 0.05;

        // Subtle contact shadow breathing with float height
        const shadowScale = 1.0 - floatY * 0.9;
        shadowPlane.scale.set(shadowScale, shadowScale, 1);
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
      window.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('bizzyqcu-theme-change', onThemeChange);
      window.removeEventListener('bizzyqcu-auth-theme', onThemeChange);
      themeObserver.disconnect();

      geometry.dispose();
      material.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTexture.dispose();
      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      title="Click to morph shape"
      className={`relative w-full h-full select-none cursor-grab active:cursor-grabbing ${className}`}
    />
  );
}
