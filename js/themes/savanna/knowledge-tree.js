// 知識之樹（中心主題）：粗壯的板根、扭轉的樹幹、往外伸的枝幹、層層樹冠、
// 樹冠下垂掛的發光果實、環繞飛舞的螢火，以及樹下一圈古老的石陣。
import * as THREE from 'three';
import { rng, noise2, smooth, blob, jitter, prep, paint, merge, taperedTube, addWind, TIME } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildKnowledgeTree(scene, at, glowTex, small, onPath = () => false) {
  const rnd = rng(101);
  const group = new THREE.Group();
  group.position.copy(at);
  scene.add(group);

  // ── 樹幹：旋轉體＋有機抖動，底部外擴成板根 ──
  const profile = [[66, -6], [60, 0], [46, 12], [39, 34], [35, 75], [37, 120], [41, 158], [36, 192], [27, 222], [19, 240]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  // 輪廓用平滑曲線插值加密，樹皮的縱向紋理與地衣斑點才有足夠的頂點可以呈現
  const profileFine = new THREE.SplineCurve(profile).getPoints(profile.length * 3);
  let trunkGeo = new THREE.LatheGeometry(profileFine, 28);
  trunkGeo = jitter(trunkGeo, 5, 3);
  const tp = trunkGeo.attributes.position;
  for (let i = 0; i < tp.count; i++) {   // 樹幹微微扭轉
    const x = tp.getX(i);
    const y = tp.getY(i);
    const z = tp.getZ(i);
    const a = y * 0.0042;
    tp.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a));
  }
  trunkGeo.computeVertexNormals();

  const parts = [trunkGeo];
  // 板根：從樹幹底部往外、往下鑽進土裡
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rnd() * 0.3;
    const L = 95 + rnd() * 50;
    const c = Math.cos(a);
    const s = Math.sin(a);
    parts.push(taperedTube([V(c * 26, 26, s * 26), V(c * 52, 10, s * 52), V(c * L * 0.8, 2, s * L * 0.8), V(c * L, -6, s * L)],
      13 + rnd() * 4, 2.2, { segments: 10, radial: 7, seed: i, wobble: 0.12 }));
  }
  // 主枝：從樹幹上段往外、往上伸向樹冠
  const ends = [];
  const twigTips = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rnd() * 0.4;
    const y0 = 182 + rnd() * 40;
    const d = 105 + rnd() * 55;
    const end = V(Math.cos(a) * d, 262 + rnd() * 36, Math.sin(a) * d);
    parts.push(taperedTube([V(Math.cos(a) * 18, y0, Math.sin(a) * 18), V(Math.cos(a) * d * 0.45, y0 + 38, Math.sin(a) * d * 0.45), end],
      14, 4, { segments: 9, radial: 7, seed: 20 + i, wobble: 0.1 }));
    ends.push(end);
    // 小分枝
    const b = a + (rnd() - 0.5) * 1.2;
    const e2 = V(end.x + Math.cos(b) * 45, end.y + 18 + rnd() * 20, end.z + Math.sin(b) * 45);
    parts.push(taperedTube([end.clone().lerp(V(0, y0, 0), 0.25), e2], 6, 2, { segments: 4, radial: 5, seed: 40 + i }));
    ends.push(e2);
    // 次級枝條：主枝中段往兩側斜伸，末端微微下垂（樹冠下方看得到枝條層次）
    for (let k = 0; k < 2; k++) {
      const c = a + (k ? 0.7 : -0.7) + (rnd() - 0.5) * 0.3;
      const from = V(Math.cos(a) * d * 0.4, y0 + 30, Math.sin(a) * d * 0.4);
      const reach = 60 + rnd() * 40;
      const tip = V(from.x + Math.cos(c) * reach, from.y + 6 - rnd() * 18, from.z + Math.sin(c) * reach);
      const midP = from.clone().lerp(tip, 0.5).add(V(0, 12, 0));
      parts.push(taperedTube([from, midP, tip], 5, 1.4, { segments: 5, radial: 5, seed: 60 + i * 2 + k, wobble: 0.15 }));
      twigTips.push(tip);
    }
  }
  const bark = new THREE.Color('#8C6A4C');
  const barkDark = new THREE.Color('#5A4130');
  const moss = new THREE.Color('#6F7F3A');
  const barkLight = new THREE.Color('#B08C66');
  const lichen = new THREE.Color('#A9B38C');
  const wood = paint(merge(parts), (p, n, c) => {
    const ridge = noise2(Math.atan2(p.z, p.x) * 4, p.y / 18);
    c.copy(bark).lerp(barkDark, smooth(-0.1, 0.5, ridge) * 0.7);
    // 縱向樹皮紋：角度方向高頻、高度方向低頻的條紋，稜線頂端偏亮
    const streak = noise2(Math.atan2(p.z, p.x) * 9 + 3, p.y / 46);
    c.lerp(barkLight, smooth(0.25, 0.6, streak) * 0.45);
    c.multiplyScalar(0.92 + 0.12 * smooth(-0.5, 0.5, streak));
    // 地衣：中段零星的灰綠色斑點
    const lich = noise2(p.x / 9 + 40, p.y / 9 + p.z / 9);
    c.lerp(lichen, smooth(0.55, 0.75, lich) * smooth(40, 90, p.y) * (1 - smooth(200, 250, p.y)) * 0.6);
    c.lerp(moss, smooth(30, -6, p.y) * 0.55 * smooth(0.2, 0.8, n.y + 0.3));   // 根部有青苔
    c.multiplyScalar(0.85 + 0.25 * smooth(-0.3, 0.9, n.y));
  });
  const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 });
  const woodMesh = new THREE.Mesh(wood, woodMat);
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;
  group.add(woodMesh);

  // ── 樹冠：每根枝頭一團，再加頂部與填補的團塊；向光面帶金色 ──
  const clumps = [];
  ends.forEach((e, i) => {
    const g = blob(i < 7 ? 66 + rnd() * 16 : 46 + rnd() * 12, 200 + i, { count: 5, detail: 1, squash: 0.62, spread: 0.6, rough: 0.14 });
    g.translate(e.x, e.y + 14, e.z);
    clumps.push(g);
  });
  [[0, 330, 0, 92], [60, 305, -40, 70], [-55, 300, 50, 70], [10, 290, 70, 64], [-40, 312, -60, 66]].forEach(([x, y, z, r], i) => {
    const g = blob(r, 300 + i, { count: 5, detail: 1, squash: 0.6, spread: 0.6, rough: 0.14 });
    g.translate(x, y, z);
    clumps.push(g);
  });
  // 次級枝條末端的小葉團：樹冠邊緣往下垂的一圈，輪廓比較不像一整顆球
  twigTips.forEach((t, i) => {
    const g = blob(26 + rnd() * 12, 400 + i, { count: 3, detail: 1, squash: 0.55, spread: 0.55, rough: 0.16 });
    g.translate(t.x, t.y - 4, t.z);
    clumps.push(g);
  });
  const CANOPY_C = V(0, 300, 0);
  const leafDeep = new THREE.Color('#3E6E31');
  const leafMid = new THREE.Color('#5E9C42');
  const leafLit = new THREE.Color('#B2D466');
  const leafGold = new THREE.Color('#E0C25A');
  const canopyGeo = paint(merge(clumps), (p, n, c) => {
    c.copy(leafMid).lerp(leafLit, smooth(0.0, 0.95, n.y) * 0.85).lerp(leafDeep, smooth(-0.1, -0.8, n.y) * 0.75);
    const sunSide = smooth(0.0, 0.8, -n.x * 0.78 + n.y * 0.47 - n.z * 0.42);   // 面向夕陽的那面偏金
    const spark = smooth(0.25, 0.6, noise2(p.x / 40, p.z / 40 + p.y / 60));
    c.lerp(leafGold, sunSide * 0.35 + spark * 0.18);
    // 內部遮蔽：樹冠中心與下緣比較暗，外側受光，層次更立體
    const out = smooth(70, 210, p.distanceTo(CANOPY_C));
    c.multiplyScalar(0.62 + 0.38 * out);
    c.lerp(leafDeep, smooth(250, 200, p.y) * smooth(0.0, -0.6, n.y) * 0.35);
  });
  const canopyMat = addWind(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, emissive: '#2A3A12', emissiveIntensity: 0.35 }),
    { amp: 0.012, height: 230, speed: 0.9 });
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  group.add(canopy);

  // ── 發光果實：掛在樹冠下緣，會緩慢呼吸 ──
  const fruitMat = new THREE.MeshStandardMaterial({ color: '#FFD27A', emissive: '#FFB43C', emissiveIntensity: 2.4, roughness: 0.4, flatShading: true });
  const FRUITS = small ? 40 : 80;
  const fruits = new THREE.InstancedMesh(prep(new THREE.IcosahedronGeometry(4.2, 0)), fruitMat, FRUITS);
  const m = new THREE.Matrix4();
  for (let i = 0; i < FRUITS; i++) {
    const a = (i / FRUITS) * Math.PI * 2 + rnd() * 0.3;
    const d = 70 + rnd() * 130;
    const s = 0.9 + rnd() * 0.8;
    m.compose(V(Math.cos(a) * d, 238 + rnd() * 34 + d * 0.12, Math.sin(a) * d), new THREE.Quaternion(), V(s, s * 1.3, s));
    fruits.setMatrixAt(i, m);
  }
  group.add(fruits);

  // ── 古老石陣：樹下一圈立石，中間是平坦的聚會地 ──
  const stoneGeo = paint(jitter(new THREE.DodecahedronGeometry(0.5, 1), 0.07, 12).translate(0, 0.35, 0), (p, n, c) => {
    c.set('#C2A27A').multiplyScalar(0.72 + 0.38 * smooth(-0.3, 0.9, n.y));
    c.lerp(new THREE.Color('#6F8A3C'), smooth(0.55, 0.95, n.y) * 0.55);   // 石頭頂上長苔
  });
  const STONES = 22;
  const stones = new THREE.InstancedMesh(stoneGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), STONES);
  for (let i = 0; i < STONES; i++) {
    const a = (i / STONES) * Math.PI * 2 + 0.07 + (rnd() - 0.5) * 0.12;
    const r = 112 + rnd() * 26;
    const big = i % 4 === 0;
    const s = big ? 30 + rnd() * 10 : 15 + rnd() * 9;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.4, rnd() * 6, (rnd() - 0.5) * 0.4));
    const sx = Math.cos(a) * r;
    const sz = Math.sin(a) * r;
    const k = onPath(at.x + sx, at.z + sz) ? 0.0001 : 1;   // 不要擋在小徑上
    m.compose(V(sx, -s * 0.12, sz), q, V(s * (1 + rnd() * 0.4) * k, s * 0.8 * k, s * k));
    stones.setMatrixAt(i, m);
  }
  stones.castShadow = true;
  stones.receiveShadow = true;
  group.add(stones);

  // ── 落葉：樹根周圍散落金黃、綠、褐色的葉片（避開小徑）──
  const LEAVES = small ? 160 : 380;
  const leafGeo = prep(new THREE.CircleGeometry(1, 5).scale(1, 0.55, 1).rotateX(-Math.PI / 2));
  const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }), LEAVES);
  const leafCols = ['#D6A84A', '#C98B3C', '#8FA64A', '#B57A3E', '#E2C064'].map((c) => new THREE.Color(c));
  let nLeaf = 0;
  for (let i = 0; i < LEAVES * 3 && nLeaf < LEAVES; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 55 + Math.pow(rnd(), 0.7) * 190;
    const lx = Math.cos(a) * r;
    const lz = Math.sin(a) * r;
    if (onPath(at.x + lx, at.z + lz)) continue;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.3, rnd() * 6.3, (rnd() - 0.5) * 0.3));
    const sz = 3 + rnd() * 3;
    m.compose(V(lx, 0.6 + rnd() * 0.4, lz), q, V(sz, sz, sz));
    leaves.setMatrixAt(nLeaf, m);
    leaves.setColorAt(nLeaf, leafCols[Math.floor(rnd() * leafCols.length)].clone().multiplyScalar(0.85 + rnd() * 0.25));
    nLeaf++;
  }
  leaves.count = nLeaf;
  leaves.receiveShadow = true;
  group.add(leaves);

  // 地面一層溫暖的光暈
  const glow = new THREE.Mesh(new THREE.CircleGeometry(260, 48), new THREE.MeshBasicMaterial({
    map: glowTex, color: '#FFC768', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 1.2;
  group.add(glow);

  // 樹冠周圍一層柔和的金色光暈（知識之樹的「靈氣」）
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: '#FFD98A', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  aura.scale.set(760, 520, 1);
  aura.position.set(0, 280, 0);
  group.add(aura);

  // 樹冠下方的暖色光
  const lamp = new THREE.PointLight('#FFC46A', 0.55, 560, 0);
  lamp.position.set(0, 210, 0);
  group.add(lamp);

  // ── 螢火：在樹冠周圍飄動（位置在著色器裡算，不佔 CPU）──
  const FF = small ? 70 : 150;
  const fpos = new Float32Array(FF * 3);
  const fseed = new Float32Array(FF);
  for (let i = 0; i < FF; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 40 + Math.sqrt(rnd()) * 230;
    fpos.set([Math.cos(a) * r, 30 + rnd() * 300, Math.sin(a) * r], i * 3);
    fseed[i] = rnd() * 100;
  }
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
  fgeo.setAttribute('seed', new THREE.BufferAttribute(fseed, 1));
  const fmat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: TIME, map: { value: glowTex }, color: { value: new THREE.Color('#FFE08A').multiplyScalar(2.4) } },
    vertexShader: `attribute float seed; uniform float uTime; varying float vA;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.6 + seed) * 14.0; p.z += cos(uTime * 0.5 + seed * 1.3) * 14.0; p.y += sin(uTime * 0.8 + seed * 0.7) * 9.0;
        vA = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 2.2 + seed * 3.0), 2.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = min(5200.0 / -mv.z, 12.0); gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 color; varying float vA;
      void main() { vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(color, t.a * vA); }`
  });
  const flies = new THREE.Points(fgeo, fmat);
  flies.frustumCulled = false;
  group.add(flies);

  return {
    group,
    pickMeshes: [woodMesh, canopy],
    height: 360,
    width: 190,
    update(t) {
      fruitMat.emissiveIntensity = 2.0 + 0.6 * Math.sin(t * 1.4);
      aura.material.opacity = 0.17 + 0.04 * Math.sin(t * 0.9);
    }
  };
}
