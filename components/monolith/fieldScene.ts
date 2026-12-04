// The Intelligence Field: the homepage hero scene, in plain three.js.
//
// One original Starlane object (a ceramic monolith inside a brushed-metal
// orbit) and a tile for each app Starlane can read from today. As the visitor
// scrolls, `progress` goes 0 → 1 and the scattered, disconnected tiles settle
// onto ordered orbits, wire themselves to the core, and data pulses travel
// inward. Tiles always turn to face the camera, so every logo stays readable.
//
// This module is loaded only on capable desktop browsers (see
// IntelligenceField.tsx); the server-rendered still covers everything else.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type FieldTile = { id: string; name: string; hex?: string; path?: string };

export type FieldHandle = {
  setProgress(p: number): void;
  setPointer(x: number, y: number): void;
  start(): void;
  stop(): void;
  renderOnce(): void;
  resize(): void;
  dispose(): void;
};

const PORCELAIN = "#F4F1EB";
const GRAPHITE = "#1A1B1E";
const SIGNAL = new THREE.Color("#B8925A"); // brass: the one accent

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Deterministic jitter so the scattered state is the same on every visit.
function rand(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function tileTexture(tile: FieldTile, maxAniso: number): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = S; c.height = S;
  const g = c.getContext("2d")!;
  // Porcelain face with a faint vertical sheen.
  const bg = g.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, "#FBF9F5");
  bg.addColorStop(1, "#ECE7DF");
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);

  const family = "'Hanken Grotesk', 'Helvetica Neue', Arial, sans-serif";
  if (tile.path && tile.hex) {
    // The vendor's mark, unaltered, in its brand colour.
    const mark = new Path2D(tile.path);
    const size = 200;
    g.save();
    g.translate((S - size) / 2, 96);
    g.scale(size / 24, size / 24);
    g.fillStyle = tile.hex;
    g.fill(mark);
    g.restore();
    g.fillStyle = GRAPHITE;
    g.font = `500 50px ${family}`;
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.fillText(tile.name, S / 2, 425, S - 56);
  } else {
    // No licensed mark available: the name, typeset, never an imitation logo.
    g.fillStyle = GRAPHITE;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const len = tile.name.length;
    g.font = `500 ${len > 9 ? 60 : 76}px ${family}`;
    g.fillText(tile.name, S / 2, S / 2, S - 60);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createField(canvas: HTMLCanvasElement, tiles: FieldTile[]): FieldHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  // Controlled lighting: one warm key that casts soft shadows, one cool rim.
  const key = new THREE.DirectionalLight("#FFF4E6", 1.8);
  key.position.set(5, 9, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -9; key.shadow.camera.right = 9;
  key.shadow.camera.top = 9; key.shadow.camera.bottom = -9;
  key.shadow.camera.near = 1; key.shadow.camera.far = 30;
  key.shadow.radius = 14;
  key.shadow.blurSamples = 8;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight("#DDE6F0", 0.55);
  rim.position.set(-7, 3, -6);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight("#FFFFFF", "#D9D3C9", 0.35));

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.07 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3.4;
  floor.receiveShadow = true;
  scene.add(floor);

  // ── The core: a graphite ceramic monolith with a brass seam ───────────────
  const core = new THREE.Group();
  scene.add(core);
  const slabGeo = new RoundedBoxGeometry(1.25, 2.6, 1.25, 6, 0.28);
  const slabMat = new THREE.MeshPhysicalMaterial({
    color: "#202125", roughness: 0.42, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.22,
  });
  const slab = new THREE.Mesh(slabGeo, slabMat);
  slab.castShadow = true;
  core.add(slab);

  const seamMat = new THREE.MeshStandardMaterial({ color: SIGNAL, emissive: SIGNAL, emissiveIntensity: 0.0, roughness: 0.3, metalness: 0.6 });
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.9, 0.02), seamMat);
  seam.position.set(0, 0, 0.63);
  core.add(seam);

  const metal = new THREE.MeshPhysicalMaterial({
    color: "#CFC9BE", metalness: 1, roughness: 0.3, anisotropy: 0.85, clearcoat: 0.3,
  });
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.035, 24, 220), metal);
  ringA.rotation.x = Math.PI / 2 - 0.22;
  ringA.castShadow = true;
  core.add(ringA);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.012, 16, 220), metal);
  ringB.rotation.x = Math.PI / 2 + 0.3;
  ringB.rotation.y = 0.35;
  core.add(ringB);

  // ── Application tiles ─────────────────────────────────────────────────────
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tileGeo = new RoundedBoxGeometry(1.3, 1.3, 0.18, 4, 0.12);
  const faceGeo = new THREE.PlaneGeometry(1.14, 1.14);
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: PORCELAIN, roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.35 });

  type T = {
    group: THREE.Group; face: THREE.Mesh; tex: THREE.CanvasTexture;
    scatter: THREE.Vector3; scatterRot: THREE.Euler; ringR: number; ringY: number; angle0: number; phase: number;
  };
  const inner = Math.ceil(tiles.length / 2);
  const T: T[] = tiles.map((tile, i) => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(tileGeo, bodyMat);
    body.castShadow = true;
    group.add(body);
    const tex = tileTexture(tile, maxAniso);
    const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    face.position.z = 0.091;
    group.add(face);
    scene.add(group);
    const onInner = i < inner;
    const k = onInner ? i : i - inner;
    const n = onInner ? inner : tiles.length - inner;
    return {
      group, face, tex,
      // Disconnected state: spread across the whole width on a jittered grid,
      // at different depths, each turned its own way.
      scatter: new THREE.Vector3(
        -8.6 + ((i * 7) % tiles.length + 0.5) * (17.2 / tiles.length) + (rand(i + 1) - 0.5) * 0.6,
        (i % 2 ? -1 : 1) * lerp(0.6, 2.3, rand(i + 21)),
        lerp(-3.2, 1.2, rand(i + 41)),
      ),
      scatterRot: new THREE.Euler((rand(i + 61) - 0.5) * 0.9, (rand(i + 81) - 0.5) * 1.1, (rand(i + 101) - 0.5) * 0.7),
      ringR: onInner ? 3.4 : 6.0,
      ringY: onInner ? 2.05 : 2.55,
      angle0: (k / n) * Math.PI * 2 + (onInner ? 0.2 : 0.2 + Math.PI / n),
      phase: rand(i + 7) * Math.PI * 2,
    };
  });

  // ── Information pathways and pulses ───────────────────────────────────────
  const SEG = 28;
  const pathMat = new THREE.LineBasicMaterial({ color: "#2A2B2F", transparent: true, opacity: 0 });
  const paths = T.map(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((SEG + 1) * 3), 3));
    const line = new THREE.Line(geo, pathMat);
    scene.add(line);
    return { line, curve: new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()) };
  });
  const pulseGeo = new THREE.SphereGeometry(0.055, 12, 12);
  const pulseMat = new THREE.MeshBasicMaterial({ color: SIGNAL, transparent: true, opacity: 0 });
  const pulses = T.map((_, i) => {
    const m = new THREE.Mesh(pulseGeo, pulseMat);
    scene.add(m);
    return { mesh: m, offset: rand(i + 131), speed: 0.16 + rand(i + 151) * 0.08 };
  });

  // ── State ─────────────────────────────────────────────────────────────────
  let target = 0;
  let progress = 0;
  const pointer = new THREE.Vector2();
  const pointerT = new THREE.Vector2();
  let running = false;
  let raf = 0;
  let last = 0;
  let time = 0;
  const camBase = new THREE.Vector3();
  const look = new THREE.Vector3(0, 0, 0);
  const tmpQ = new THREE.Quaternion();
  const tmpM = new THREE.Matrix4();
  const tmpV = new THREE.Vector3();
  const coreAnchor = new THREE.Vector3(0, 0.2, 0);

  function frame(dt: number) {
    time += dt;
    // Ease toward the scroll target so the field never jumps.
    progress += (target - progress) * Math.min(1, dt * 4);
    pointer.lerp(pointerT, Math.min(1, dt * 3));
    const p = progress;

    // Camera: from a level, distant view of loose parts to a slightly raised,
    // closer view of the organized network, with pointer parallax on top.
    const cp = smooth(clamp01(p));
    camBase.set(lerp(0, 0.3, cp), lerp(0.4, 1.1, cp), lerp(14, 12.6, cp));
    camera.position.set(camBase.x + pointer.x * 0.7, camBase.y + pointer.y * 0.4, camBase.z);
    camera.lookAt(look);

    core.rotation.y = time * 0.12;
    ringB.rotation.z = time * 0.05;
    seamMat.emissiveIntensity = 0.15 + smooth(clamp01((p - 0.3) / 0.6)) * 1.6;

    const orbit = time * 0.03;
    T.forEach((t, i) => {
      const local = smooth(clamp01((p - i * 0.025) / 0.62));
      // Organized state: two concentric ellipses that face the visitor, the
      // inner ring in front of the outer, so no tile hides another or the core.
      const a = t.angle0 + orbit;
      const ox = Math.cos(a) * t.ringR;
      const oy = Math.sin(a) * t.ringY;
      const oz = (t.ringR < 5 ? 0.5 : -1.1) - oy * 0.18;
      const bob = Math.sin(time * 0.6 + t.phase) * 0.08;
      const drift = (1 - local) * Math.sin(time * 0.25 + t.phase) * 0.25;
      t.group.position.set(
        lerp(t.scatter.x, ox, local) + drift,
        lerp(t.scatter.y, oy, local) + bob,
        lerp(t.scatter.z, oz, local),
      );
      // Face the camera (yaw and pitch), plus the scattered tilt fading out.
      tmpM.lookAt(camera.position, t.group.position, camera.up);
      tmpQ.setFromRotationMatrix(tmpM);
      t.group.quaternion.copy(tmpQ);
      const s = 1 - local;
      t.group.rotateX(t.scatterRot.x * s + Math.sin(time * 0.5 + t.phase) * 0.03);
      t.group.rotateY(t.scatterRot.y * s + Math.cos(time * 0.4 + t.phase) * 0.04);
      t.group.rotateZ(t.scatterRot.z * s);

      // Pathway from this tile into the core.
      const path = paths[i];
      const from = t.group.position;
      const mid = tmpV.copy(from).add(coreAnchor).multiplyScalar(0.5);
      mid.y += 0.9;
      path.curve.v0.copy(from);
      path.curve.v1.copy(mid);
      path.curve.v2.copy(coreAnchor);
      const arr = (path.line.geometry.getAttribute("position") as THREE.BufferAttribute);
      for (let s2 = 0; s2 <= SEG; s2++) {
        path.curve.getPoint(s2 / SEG, tmpV);
        arr.setXYZ(s2, tmpV.x, tmpV.y, tmpV.z);
      }
      arr.needsUpdate = true;

      const pl = pulses[i];
      const tt = (time * pl.speed + pl.offset) % 1;
      path.curve.getPoint(tt, pl.mesh.position);
    });

    const wire = smooth(clamp01((p - 0.35) / 0.45));
    pathMat.opacity = wire * 0.28;
    pulseMat.opacity = smooth(clamp01((p - 0.55) / 0.35));
    renderer.render(scene, camera);
  }

  function loop() {
    if (!running) return;
    const now = performance.now();
    frame(Math.min((now - last) / 1000, 0.05));
    last = now;
    raf = requestAnimationFrame(loop);
  }

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the whole field in frame on narrower windows.
    // Fit the outer orbit (about ±7.6 units wide at ~12.6 away) on any shape.
    const fitV = (2 * Math.atan(Math.tan(0.543) / (w / h)) * 180) / Math.PI;
    camera.fov = Math.max(30, Math.min(fitV, 52));
    camera.updateProjectionMatrix();
  }
  resize();

  return {
    setProgress(p) { target = clamp01(p); },
    setPointer(x, y) { pointerT.set(x, y); },
    start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); },
    stop() { running = false; cancelAnimationFrame(raf); },
    renderOnce() { progress = target; frame(0); },
    resize,
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      T.forEach((t) => { t.tex.dispose(); (t.face.material as THREE.Material).dispose(); });
      paths.forEach((p) => p.line.geometry.dispose());
      [slabGeo, tileGeo, faceGeo, pulseGeo, seam.geometry, ringA.geometry, ringB.geometry, floor.geometry].forEach((g) => g.dispose());
      [slabMat, seamMat, metal, bodyMat, pathMat, pulseMat, floor.material as THREE.Material].forEach((m) => m.dispose());
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
