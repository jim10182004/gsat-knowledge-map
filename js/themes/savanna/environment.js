// Savanna World 的環境：黃昏天空、陽光、低多邊形雲、地形、河流、泥土小徑。
import * as THREE from 'three';
import { rng, fbm, smooth, lerp, blob, prep, paint, merge, canvasTexture, TIME } from './util.js';

export const PALETTE = {
  zenith: '#5B8CC9', skyMid: '#A9C8E2', horizon: '#F3C590', sunGlow: '#FFD79A',
  fog: '#EAD8BC',
  grassGold: '#CDB35E', grassDry: '#DDC27A', grassGreen: '#8EA443', grassLush: '#65973F',
  dirt: '#B07D4D', sand: '#D9C08E', hill: '#7C8C45', hillDark: '#566B34', rockFace: '#9C8B74'
};

// 陽光方向：左後方、仰角約 28 度的黃昏斜陽（影子長、側光立體）
export const SUN_DIR = new THREE.Vector3(-0.78, 0.47, -0.42).normalize();

export function buildSky(scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      zenith: { value: new THREE.Color(PALETTE.zenith) },
      mid: { value: new THREE.Color(PALETTE.skyMid) },
      horizon: { value: new THREE.Color(PALETTE.horizon) },
      sunCol: { value: new THREE.Color(PALETTE.sunGlow) },
      sunDir: { value: SUN_DIR }
    },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 zenith, mid, horizon, sunCol, sunDir;
      void main() {
        float y = vDir.y;
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.22, y));
        c = mix(c, zenith, smoothstep(0.22, 0.85, y));
        c = mix(c, horizon * 0.92, smoothstep(0.0, -0.2, y));
        float s = max(dot(vDir, sunDir), 0.0);
        c += sunCol * (pow(s, 6.0) * 0.35 + pow(s, 60.0) * 0.6);
        c += vec3(1.0, 0.95, 0.85) * smoothstep(0.9985, 0.9993, s) * 1.2;   // 太陽本體
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5200, 48, 24), mat);
  sky.renderOrder = -1;
  scene.add(sky);
  scene.fog = new THREE.Fog(PALETTE.fog, 1900, 5600);
  return sky;
}

export function buildLights(scene, renderer, small) {
  scene.add(new THREE.HemisphereLight('#D3E5F6', '#A2804F', 1.25));
  const sun = new THREE.DirectionalLight('#FFDDB0', 2.6);
  sun.position.copy(SUN_DIR).multiplyScalar(1800);
  sun.target.position.set(60, 0, -40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -950, right: 950, top: 950, bottom: -950, near: 200, far: 3800 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 1.2;
  scene.add(sun, sun.target);
  // 正面補光（很弱、冷色），避免背光面全黑
  const fill = new THREE.DirectionalLight('#BFD3F0', 0.45);
  fill.position.set(600, 500, 900);
  scene.add(fill);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  return sun;
}

// 低多邊形的雲：幾團白色塊，在遠處慢慢飄
export function buildClouds(scene) {
  const rnd = rng(41);
  const geo = paint(blob(1, 5, { count: 6, detail: 1, squash: 0.45, spread: 0.9, rough: 0.12 }), (p, n, c) => {
    c.set('#FFFFFF').lerp(new THREE.Color('#F1D7BD'), smooth(0.2, -0.4, p.y) * 0.8);
  });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, emissive: '#F6E5D0', emissiveIntensity: 0.35, fog: false });
  const N = 11;
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  const clouds = [];
  for (let i = 0; i < N; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 2700 + rnd() * 1300;
    clouds.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: 900 + rnd() * 700, s: 140 + rnd() * 160, sp: 4 + rnd() * 5 });
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const update = (t) => {
    clouds.forEach((c, i) => {
      const x = c.x + ((t * c.sp + 4000) % 8000) - 4000;
      m.compose(new THREE.Vector3(x, c.y, c.z), q, new THREE.Vector3(c.s * 1.8, c.s, c.s * 1.2));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  scene.add(mesh);
  return { update };
}

// 地形：起伏的低多邊形地面，顏色依位置、高度、離河遠近混出草原的層次
export function buildTerrain(scene, world, small) {
  const SIZE = 6400;
  const SEG = small ? 150 : 220;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const rnd = rng(3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + (rnd() - 0.5) * 6;   // 稍微打散格點，避免太規則
    const z = p.getZ(i) + (rnd() - 0.5) * 6;
    p.setX(i, x);
    p.setZ(i, z);
    p.setY(i, world.heightAt(x, z));
  }
  geo.computeVertexNormals();
  const C = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, new THREE.Color(v)]));
  const tmp = new THREE.Color();
  const zoneC = new THREE.Color();
  const dirtC = new THREE.Color();
  paint(geo, (v, n, c) => {
    const x = v.x;
    const z = v.z;
    const r = Math.hypot(x, z);
    const patch = fbm(x / 340 + 11, z / 340 - 4, 3);
    const fine = fbm(x / 60, z / 60, 2);
    // 基底：金黃草地，斑塊狀混入乾草與綠草
    c.copy(C.grassGold).lerp(C.grassDry, smooth(0.1, 0.5, patch));
    c.lerp(C.grassGreen, smooth(0.05, -0.3, patch) * 0.9);
    c.lerp(C.grassLush, smooth(-0.2, -0.5, patch) * 0.5);
    // 知識分區：每個類別方向有自己的地面色（青草原、金色草原、紅土丘…），邊界平滑過渡
    const zk = world.zoneColor(x, z, 'ground', zoneC);
    if (zk > 0.01) c.lerp(zoneC.multiplyScalar(1 / zk), zk * 0.82);
    // 裸土斑塊：斑駁的泥土色，顏色跟著分區走（紅土區偏紅、沙地偏淺）
    const bare = smooth(0.32, 0.5, fbm(x / 95 - 7, z / 95 + 3, 3)) * smooth(60, 160, r);
    if (bare > 0.01) {
      const dk = world.zoneColor(x, z, 'dirt', dirtC);
      dirtC.multiplyScalar(dk > 0.01 ? 1 / dk : 0).lerp(C.dirt, 1 - dk);
      c.lerp(dirtC, bare * 0.55);
    }
    // 知識之樹周圍比較青翠
    c.lerp(C.grassLush, (1 - smooth(120, 420, r)) * 0.55);
    // 河邊：濕潤的綠，再靠近是沙岸
    const ri = world.riverInfo(x, z);
    const bank = ri.w / 2;
    c.lerp(C.grassLush, (1 - smooth(bank + 20, bank + 260, ri.d)) * 0.7);
    c.lerp(C.sand, (1 - smooth(bank - 4, bank + 34, ri.d)));
    // 遠方丘陵：橄欖綠，越高越深
    const hillK = smooth(30, 160, v.y);
    c.lerp(C.hill, hillK * 0.8).lerp(C.hillDark, smooth(140, 320, v.y) * 0.7);
    // 陡坡露出岩面
    c.lerp(C.rockFace, smooth(0.86, 0.68, n.y) * 0.75);
    // 小徑兩旁被踩得比較禿
    c.lerp(C.dirt, (1 - smooth(8, 44, world.pathDist(x, z))) * 0.35);
    // 細碎明暗
    tmp.copy(c).multiplyScalar(1 + fine * 0.12);
    c.copy(tmp);
  });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.96, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// 河流：沿曲線的帶狀水面，著色器做流動的波光、岸邊泡沫與天空反光
export function buildRiver(scene, world) {
  const N = 260;
  const pos = [];
  const uv = [];
  const idx = [];
  const pts = world.riverCurve.getSpacedPoints(N);
  const len = world.riverCurve.getLength();
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const P = pts[i];
    const T = world.riverCurve.getTangentAt(Math.min(t, 0.9999));
    const nx = -T.z;
    const nz = T.x;
    const w = world.riverWidth(t) / 2 + 6;
    pos.push(P.x + nx * w, -6, P.z + nz * w, P.x - nx * w, -6, P.z - nz * w);
    uv.push(0, (t * len) / 120, 1, (t * len) / 120);
    if (i < N) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    fog: true, transparent: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: TIME,
      deep: { value: new THREE.Color('#1F6A86') }, shallow: { value: new THREE.Color('#4FA7A6') },
      skyC: { value: new THREE.Color('#9FCBE6') }, foam: { value: new THREE.Color('#F4F1E2') }
    }]),
    vertexShader: `varying vec2 vUv; varying vec3 vWorld;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vWorld; uniform float uTime; uniform vec3 deep, shallow, skyC, foam;
      #include <fog_pars_fragment>
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float edge = abs(vUv.x - 0.5) * 2.0;
        vec3 c = mix(deep, shallow, smoothstep(0.35, 1.0, edge));
        vec2 flow = vec2(vUv.x * 3.0, vUv.y * 1.6 - uTime * 0.35);
        float ripple = n(flow * 3.0) * 0.6 + n(flow * 7.0 + 3.1) * 0.4;
        float glint = smoothstep(0.72, 0.9, ripple);
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
        c = mix(c, skyC, fres * 0.35 + glint * 0.25);
        float f = smoothstep(0.78, 0.97, edge + (n(flow * 9.0) - 0.5) * 0.18);
        c = mix(c, foam, f * 0.85);
        gl_FragColor = vec4(c, mix(0.86, 0.6, f));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = false;
  scene.add(mesh);
  return mesh;
}

// 泥土小徑：每條隸屬關係一條略彎的帶子，主幹道寬、支線窄；邊緣用貼圖做出柔和的草地交界
export function buildPaths(scene, world) {
  const tex = canvasTexture((g, w, h) => {
    const img = g.createImageData(w, h);
    const r = rng(9);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / (w - 1);
        const edge = Math.abs(u - 0.5) * 2;
        const wob = Math.sin(y * 0.21) * 0.06 + Math.sin(y * 0.07 + 1.3) * 0.05;
        const a = 1 - smooth(0.62 + wob, 0.98 + wob, edge);
        const tone = 0.86 + r() * 0.22 - smooth(0.4, 0.0, edge) * 0.06 * (Math.sin(y * 0.5) > 0.6 ? 1 : 0);
        const i = (y * w + x) * 4;
        img.data[i] = 176 * tone;
        img.data[i + 1] = 128 * tone;
        img.data[i + 2] = 82 * tone;
        img.data[i + 3] = a * 255;
      }
    }
    g.putImageData(img, 0, 0);
  }, 64, 256);
  tex.wrapT = THREE.RepeatWrapping;
  const pos = [];
  const uv = [];
  const idx = [];
  let base = 0;
  const rnd = rng(17);
  world.pathCurves = [];
  world.edges.forEach((e) => {
    const a = new THREE.Vector3(e.ax, 0, e.az);
    const b = new THREE.Vector3(e.bx, 0, e.bz);
    const len = a.distanceTo(b);
    const dir = b.clone().sub(a).normalize();
    const nrm = new THREE.Vector3(-dir.z, 0, dir.x);
    const mid = a.clone().lerp(b, 0.5).add(nrm.clone().multiplyScalar((rnd() - 0.5) * len * 0.16));
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    world.pathCurves.push(curve);
    const N = Math.max(8, Math.round(len / 14));
    const width = e.main ? 34 : 20;
    const pts = curve.getSpacedPoints(N);
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const T = curve.getTangentAt(t);
      const nx = -T.z;
      const nz = T.x;
      const w = width / 2 * (1 + 0.12 * Math.sin(t * 17 + rnd()));
      const P = pts[i];
      pos.push(P.x + nx * w, 0.9, P.z + nz * w, P.x - nx * w, 0.9, P.z - nz * w);
      uv.push(0, (t * len) / 90, 1, (t * len) / 90);
      if (i < N) idx.push(base + i * 2, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 3);
    }
    base += (N + 1) * 2;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    map: tex, transparent: true, depthWrite: false, roughness: 1,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  scene.add(mesh);

  // 主幹道兩旁的小石塊
  const stoneGeo = prep(new THREE.DodecahedronGeometry(1, 0));
  const stones = [];
  world.edges.filter((e) => e.main).forEach((e) => {
    const len = Math.hypot(e.bx - e.ax, e.bz - e.az);
    const dx = (e.bx - e.ax) / len;
    const dz = (e.bz - e.az) / len;
    for (let d = 150; d < len - 60; d += 30 + rnd() * 18) {
      [-1, 1].forEach((s) => {
        if (rnd() < 0.35) return;
        const off = 23 + rnd() * 6;
        stones.push([e.ax + dx * d - dz * off * s, e.az + dz * d + dx * off * s, 2.5 + rnd() * 2.5]);
      });
    }
  });
  const sm = new THREE.InstancedMesh(stoneGeo, new THREE.MeshStandardMaterial({ color: '#A89983', flatShading: true, roughness: 0.9 }), stones.length);
  const m = new THREE.Matrix4();
  stones.forEach(([x, z, s], i) => {
    m.compose(new THREE.Vector3(x, s * 0.25, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd())),
      new THREE.Vector3(s, s * 0.6, s));
    sm.setMatrixAt(i, m);
  });
  sm.castShadow = true;
  sm.receiveShadow = true;
  scene.add(sm);
  return mesh;
}

// 沿著主幹道從知識之樹往外流動的金色光點（自然能量）
export function buildMotes(scene, world, glowTex) {
  const list = [];
  world.edges.forEach((e, ei) => {
    const k = e.main ? 3 : 1;
    for (let j = 0; j < k; j++) list.push({ e, curve: world.pathCurves[ei], off: (ei * 0.37 + j / k) % 1, sp: e.main ? 70 : 45 });
  });
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(list.length * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = new THREE.PointsMaterial({
    map: glowTex, color: new THREE.Color('#FFE6A0').multiplyScalar(2.2), size: 7, sizeAttenuation: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const tmpV = new THREE.Vector3();
  scene.add(pts);
  return {
    update(t) {
      list.forEach((m, i) => {
        const len = Math.hypot(m.e.bx - m.e.ax, m.e.bz - m.e.az);
        const k = ((t * m.sp) / len + m.off) % 1;
        m.curve.getPointAt(k, tmpV);
        arr[i * 3] = tmpV.x;
        arr[i * 3 + 1] = 6 + Math.sin(k * Math.PI) * 6;
        arr[i * 3 + 2] = tmpV.z;
      });
      geo.attributes.position.needsUpdate = true;
    }
  };
}

export { merge };

// 遠山：兩層環繞的山脊剪影（近層橄欖綠、遠層偏藍灰），顏色往地平線漸淡，做出空氣遠近感。
// 不受場景霧影響（顏色已經預先混好），低角度探索時天際線才有層次；總覽時在畫面最上緣。
export function buildMountains(scene) {
  const horizon = new THREE.Color(PALETTE.horizon).lerp(new THREE.Color(PALETTE.fog), 0.5);
  const layers = [
    { r: 4250, base: 170, amp: 330, freq: 5.5, seed: 3, col: '#7E8C6A', haze: 0.42 },
    { r: 4750, base: 300, amp: 520, freq: 3.2, seed: 9, col: '#8F95A6', haze: 0.62 }
  ];
  const group = new THREE.Group();
  layers.forEach((L) => {
    const N = 220;
    const pos = [];
    const col = [];
    const top = new THREE.Color(L.col).lerp(horizon, L.haze);
    const foot = horizon.clone();
    const cA = new THREE.Color();
    const cB = new THREE.Color();
    const hAt = (i) => {
      const a = (i / N) * Math.PI * 2;
      const u = Math.cos(a) * L.freq;
      const v = Math.sin(a) * L.freq;
      const ridge = 1 - Math.abs(fbm(u + L.seed, v - L.seed, 4));   // 稜線狀的起伏
      return L.base + L.amp * Math.pow(Math.max(0, ridge), 1.6) + fbm(u * 4, v * 4, 2) * 40;
    };
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2;
      const a1 = ((i + 1) / N) * Math.PI * 2;
      const h0 = hAt(i);
      const h1 = hAt(i + 1);
      const p = (a, h) => [Math.cos(a) * L.r, h, Math.sin(a) * L.r];
      // 每一面的明暗跟坡向有關（面向太陽亮一點），做出低多邊形的切面感
      const facing = Math.max(0, Math.cos(a0 + 0.5 - Math.atan2(SUN_DIR.z, SUN_DIR.x)));
      const shade = 0.9 + 0.16 * facing + (h1 - h0) / 2400;
      cA.copy(top).multiplyScalar(shade);
      cB.copy(foot);
      const verts = [p(a0, -60), p(a1, -60), p(a1, h1), p(a0, -60), p(a1, h1), p(a0, h0)];
      const cols = [cB, cB, cA, cB, cA, cA];
      verts.forEach((v, k) => { pos.push(...v); col.push(cols[k].r, cols[k].g, cols[k].b); });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = -0.5;
    group.add(mesh);
  });
  scene.add(group);
  return group;
}
