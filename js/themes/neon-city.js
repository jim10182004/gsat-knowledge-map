// Neon City 主題：原本的夜晚霓虹城市。
// 第 0 階段從 js/progress-map.js 原封不動搬過來（只把標籤、鏡頭建立交給核心），畫面應與搬移前完全相同。
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { doneCount } from '../learning-state.js';

export const id = 'neon';
export const label = 'Neon City';

// 核心用這組設定建立鏡頭與 OrbitControls（順序與搬移前相同）
export const cameraSetup = {
  fov: 42, near: 1, far: 7000,
  home: [170, 760, 940],
  target: [170, 0, 60],
  start: [900, 1650, 2100],   // 開場從遠處飛進來
  controls: { maxPolarAngle: 1.32, minDistance: 120, maxDistance: 1900 }
};

export function build(ctx) {
  const { renderer, scene, camera, lay, nodeById, P, pickables, DPR } = ctx;

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  // 顏色：中心是紫色，每個類別（街區）一種霓虹色，子節點跟著所屬類別
  const CENTER_COLOR = '#A78BFA';
  const CAT_COLORS = ['#22D3EE', '#F472B6', '#84CC16', '#60A5FA', '#FB923C', '#34D399', '#E879F9', '#F43F5E'];
  const catIndex = new Map(lay.nodes.filter((n) => n.type === 'category').map((n, i) => [n.raw.id, i]));
  const colorOf = (n) => (n.type === 'center' ? CENTER_COLOR
    : CAT_COLORS[(catIndex.get(n.type === 'category' ? n.raw.id : n.catId) || 0) % CAT_COLORS.length]);
  // 亮度超過 1 的顏色會被光暈（bloom）放大，用來做霓虹效果
  const neon = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

  function canvasTexture(draw, w = 128, h = 128) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // 柔和的圓形光暈貼圖（地面光、流動光點都用它）
  const GLOW_TEX = canvasTexture((g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.3, 'rgba(255,255,255,0.4)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, w);
  });

  scene.background = canvasTexture((g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#02040C');
    grd.addColorStop(0.55, '#081331');
    grd.addColorStop(1, '#13275A');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  }, 2, 512);
  scene.fog = new THREE.Fog('#0C1A3D', 1250, 3200);

  // 燈光：冷色月光＋天光，中心與各街區再加彩色點光
  scene.add(new THREE.HemisphereLight('#6A80C4', '#060A18', 0.9));
  const moon = new THREE.DirectionalLight('#AFC4FF', 1.1);
  moon.position.set(-420, 820, 380);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.bias = -0.0004;
  Object.assign(moon.shadow.camera, { left: -760, right: 760, top: 760, bottom: -760, near: 10, far: 2400 });
  scene.add(moon);
  const coreLight = new THREE.PointLight(CENTER_COLOR, 0.9, 620, 0);
  coreLight.position.set(0, 150, 0);
  scene.add(coreLight);

  // 星空（只在上半球）
  (function stars() {
    let seed = 3;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const n = 900;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = rand() * Math.PI * 2;
      const y = 0.1 + rand() * 0.9;
      const r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(th) * r * 3400, y * 3400, Math.sin(th) * r * 3400], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({
      color: '#D6E4FF', size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false, depthWrite: false
    })));
  })();

  // 地面：深色地板＋發光格線
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4400, 4400),
    new THREE.MeshStandardMaterial({ color: '#0A1226', roughness: 0.92, metalness: 0.08 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const grid = new THREE.GridHelper(4400, 110, '#2B4C9E', '#16295C');
  grid.material.transparent = true;
  grid.material.opacity = 0.55;
  grid.material.depthWrite = false;
  grid.position.y = 0.4;
  scene.add(grid);

  function glowDisc(hex, radius, opacity, x = 0, z = 0, y = 0.7) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), new THREE.MeshBasicMaterial({
      map: GLOW_TEX, color: hex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  }
  glowDisc(CENTER_COLOR, 560, 0.22);

  // 每個類別街區：地面彩色光暈＋一盞同色點光
  lay.nodes.filter((n) => n.type === 'category').forEach((cat) => {
    const kids = lay.nodes.filter((k) => k.parentId === cat.raw.id);
    const reach = kids.reduce((m, k) => Math.max(m, Math.hypot(k.x - cat.x, k.y - cat.y)), 80) + 95;
    glowDisc(colorOf(cat), reach, 0.11, cat.x, cat.y);
    const light = new THREE.PointLight(colorOf(cat), 0.55, reach * 1.6, 0);
    light.position.set(cat.x, 95, cat.y);
    scene.add(light);
  });

  // 中央廣場：深色圓台＋霓虹圓環＋旋轉的弧線
  const flat = (m, y) => { m.rotation.x = -Math.PI / 2; m.position.y = y; return m; };
  const lineMat = (hex, k, opacity = 1) => new THREE.MeshBasicMaterial({
    color: neon(hex, k), transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: false
  });
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(134, 134, 2, 64),
    new THREE.MeshStandardMaterial({ color: '#101935', metalness: 0.55, roughness: 0.35 }));
  plaza.position.y = 1;
  plaza.receiveShadow = true;
  scene.add(plaza);
  scene.add(flat(new THREE.Mesh(new THREE.RingGeometry(129, 134, 96), lineMat(CENTER_COLOR, 2.4)), 2.2));
  const plazaArcs = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    plazaArcs.add(flat(new THREE.Mesh(new THREE.RingGeometry(148, 153, 40, 1, i * Math.PI / 2, Math.PI / 3),
      lineMat(CENTER_COLOR, 1.7, 0.9)), 0));
  }
  plazaArcs.position.y = 1.4;
  scene.add(plazaArcs);

  // 道路：沿著圖譜的隸屬關係；兩側霓虹燈條＋從中心往外流動的光點
  const roadMat = new THREE.MeshStandardMaterial({ color: '#0E1731', roughness: 0.55, metalness: 0.4 });
  const dashMat = new THREE.MeshBasicMaterial({ color: '#3A4E8C' });
  const pulses = [];
  lay.edges.forEach(([a, b], ei) => {
    const na = nodeById.get(a);
    const nb = nodeById.get(b);
    const pa = P(na);
    const pb = P(nb);
    const len = pa.distanceTo(pb);
    const main = na.type === 'center';
    const w = main ? 30 : 16;
    const hex = colorOf(nb);
    const g = new THREE.Group();
    g.position.copy(pa).lerp(pb, 0.5);
    g.lookAt(pb.x, 0, pb.z);
    const road = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, len), roadMat);
    road.position.y = 1;
    road.receiveShadow = true;
    g.add(road);
    const stripMat = new THREE.MeshBasicMaterial({ color: neon(hex, main ? 1.6 : 1.3) });
    [-1, 1].forEach((s) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, len), stripMat);
      strip.position.set(s * (w / 2 - 0.7), 1.8, 0);
      g.add(strip);
    });
    if (main) {
      for (let d = 20; d < len - 20; d += 34) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(2, 0.4, 14), dashMat);
        dash.position.set(0, 1.8, -len / 2 + d);
        g.add(dash);
      }
    }
    scene.add(g);
    const count = main ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: GLOW_TEX, color: neon(hex, 2.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      sp.scale.setScalar(main ? 30 : 20);
      scene.add(sp);
      pulses.push({ sp, pa, pb, len, offset: (ei * 0.37 + k / count) % 1, speed: main ? 160 : 110 });
    }
  });

  // 大樓立面：深色玻璃＋窗戶。map 是白天看得到的顏色，emissiveMap 是會發光的窗戶
  function facade(hex, seed) {
    let s = seed * 7919 + 17;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const tint = new THREE.Color(hex);
    const windows = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const lit = rand() < 0.74;
        const warm = rand() < 0.16;
        windows.push({ x: c * 32 + 5, y: r * 32 + 8, lit, warm, k: 0.55 + rand() * 0.45 });
      }
    }
    const mk = (draw) => {
      const t = canvasTexture(draw);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      return t;
    };
    const map = mk((g) => {
      g.fillStyle = '#0B1328';
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#18264A';
      for (let y = 0; y < 128; y += 32) g.fillRect(0, y, 128, 3);
      windows.forEach((w) => {
        g.fillStyle = w.lit ? `#${tint.clone().multiplyScalar(0.32).getHexString()}` : '#16223F';
        g.fillRect(w.x, w.y, 22, 19);
      });
    });
    const emissiveMap = mk((g) => {
      g.fillStyle = '#000000';
      g.fillRect(0, 0, 128, 128);
      windows.forEach((w) => {
        if (!w.lit) return;
        const col = w.warm ? new THREE.Color('#FFE3AE') : tint.clone().lerp(new THREE.Color('#FFFFFF'), 0.3);
        g.fillStyle = `#${col.multiplyScalar(w.k).getHexString()}`;
        g.fillRect(w.x, w.y, 22, 19);
      });
    });
    return [map, emissiveMap];
  }

  // 外框：屋頂的邊最亮，其他邊比較淡
  function rimLines(geo, hex) {
    const p = new THREE.EdgesGeometry(geo, 20).attributes.position.array;
    const top = [];
    const rest = [];
    for (let i = 0; i < p.length; i += 6) {
      (p[i + 1] > 0.99 && p[i + 4] > 0.99 ? top : rest).push(...p.slice(i, i + 6));
    }
    const mk = (arr, color, opacity) => new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)),
      new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
    return [mk(top, neon(hex, 2.6), 1), mk(rest, neon(hex, 1.2), 0.45)];
  }

  const GEOMS = {
    center: new THREE.CylinderGeometry(0.42, 0.5, 1, 8).translate(0, 0.5, 0),     // 八角形主塔
    category: new THREE.CylinderGeometry(0.5, 0.5, 1, 6).translate(0, 0.5, 0),     // 六角形街區塔
    sub: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  };
  const ROOF_GEOMS = {
    center: new THREE.CircleGeometry(0.34, 32).rotateX(-Math.PI / 2).translate(0, 1.003, 0),
    category: new THREE.CircleGeometry(0.38, 32).rotateX(-Math.PI / 2).translate(0, 1.003, 0),
    sub: new THREE.PlaneGeometry(0.78, 0.78).rotateX(-Math.PI / 2).translate(0, 1.003, 0)
  };
  const PERIMETER = { center: 3.1, category: 3, sub: 1 };   // 立面繞一圈約等於幾個面寬（決定窗戶密度）

  const STYLE = {
    center: { w: 104, h: 190 },
    category: { w: 76, h: 108 },
    sub: { w: 48, h: 30 },
    subEmpty: { h: 22 }
  };

  const buildings = new Map();   // 節點 id → { mesh, texs, side, roof, h, targetH, glow, targetGlow, node, label, w, color }
  let beacon = null;

  lay.nodes.forEach((n, i) => {
    const hasQuiz = n.type === 'sub';
    const st = STYLE[n.type];
    const hex = colorOf(n);
    const texs = facade(hex, i + 1);
    const glow = hasQuiz ? 0.4 : 0.95;
    const side = new THREE.MeshStandardMaterial({
      map: texs[0], emissiveMap: texs[1], emissive: '#FFFFFF', emissiveIntensity: glow, metalness: 0.5, roughness: 0.36
    });
    const topMat = new THREE.MeshStandardMaterial({ color: '#0D1530', metalness: 0.6, roughness: 0.3 });
    const mats = n.type === 'sub' ? [side, side, topMat, topMat, side, side] : [side, topMat, topMat];
    const mesh = new THREE.Mesh(GEOMS[n.type], mats);
    mesh.position.copy(P(n));
    mesh.scale.set(st.w, st.h, st.w);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { kind: 'building', id: n.raw.id };
    texs.forEach((t) => t.repeat.set((st.w * PERIMETER[n.type]) / 32, st.h / 32));
    rimLines(GEOMS[n.type], hex).forEach((l) => mesh.add(l));
    const roof = new THREE.Mesh(ROOF_GEOMS[n.type], new THREE.MeshBasicMaterial({ color: neon(hex, 0.05 + 0.13 * glow) }));
    mesh.add(roof);
    scene.add(mesh);
    pickables.push(mesh);

    if (n.type === 'center') {
      // 主塔頂：皇冠、尖塔、會呼吸的信號燈與一道往上的光柱
      const top = st.h;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(30, 40, 26, 8), new THREE.MeshStandardMaterial({
        color: '#1A1340', emissive: neon(CENTER_COLOR, 0.5), metalness: 0.6, roughness: 0.3
      }));
      crown.position.copy(P(n)).setY(top + 13);
      crown.castShadow = true;
      scene.add(crown);
      rimLines(new THREE.CylinderGeometry(30, 40, 26, 8).translate(0, 13, 0).scale(1, 1 / 26, 1), CENTER_COLOR)
        .forEach((l) => { l.position.copy(crown.position).setY(top); l.scale.set(1, 26, 1); scene.add(l); });
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.2, 80, 8), lineMat(CENTER_COLOR, 1.8));
      spire.position.copy(P(n)).setY(top + 26 + 40);
      scene.add(spire);
      beacon = new THREE.Mesh(new THREE.SphereGeometry(6, 20, 14), new THREE.MeshBasicMaterial({ color: neon('#F5F3FF', 3.2) }));
      beacon.position.copy(P(n)).setY(top + 26 + 82);
      scene.add(beacon);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(5, 34, 1500, 32, 1, true), new THREE.MeshBasicMaterial({
        color: neon(CENTER_COLOR, 1), transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false
      }));
      beam.position.copy(P(n)).setY(top + 26 + 82 + 750);
      scene.add(beam);
    }

    buildings.set(n.raw.id, {
      mesh, texs, side, roof, h: st.h, targetH: st.h, glow, targetGlow: glow,
      node: n, w: st.w, hasQuiz, style: st, color: hex
    });
  });

  // 外圍的城市天際線：只是背景，不能點
  (function skyline() {
    let seed = 11;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const tones = ['#6D8BE0', '#7DD3FC', '#C4B5FD', '#93C5FD'];
    const bases = tones.map((c, i) => facade(c, 500 + i));
    const segDist = (p, a, b) => {
      const ab = b.clone().sub(a);
      const t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq()));
      return p.distanceTo(a.clone().add(ab.multiplyScalar(t)));
    };
    let placed = 0;
    for (let tries = 0; tries < 1500 && placed < 75; tries++) {
      const ang = rand() * Math.PI * 2;
      const r = 640 + rand() * 1050;
      const p = new THREE.Vector3(Math.cos(ang) * r, 0, Math.sin(ang) * r);
      if (lay.nodes.some((n) => P(n).distanceTo(p) < 130)) continue;
      if (lay.edges.some(([a, b]) => segDist(p, P(nodeById.get(a)), P(nodeById.get(b))) < 45)) continue;
      const w = 30 + rand() * 42;
      const h = 24 + rand() * (40 + (r - 640) * 0.13);
      const k = placed % tones.length;
      const texs = bases[k].map((t) => {
        const c = t.clone();
        c.repeat.set(w / 32, h / 32);
        c.needsUpdate = true;
        return c;
      });
      const mat = new THREE.MeshStandardMaterial({
        map: texs[0], emissiveMap: texs[1], emissive: '#FFFFFF', emissiveIntensity: 0.22 + rand() * 0.35, metalness: 0.5, roughness: 0.4
      });
      const m = new THREE.Mesh(GEOMS.sub, mat);
      m.position.copy(p);
      m.scale.set(w, h, w * (0.8 + rand() * 0.4));
      scene.add(m);
      placed++;
    }
  })();

  // 選取的建築：地面上會呼吸的光環
  const halo = flat(new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 72), new THREE.MeshBasicMaterial({
    color: neon('#FDE68A', 2.4), transparent: true, opacity: 0.95, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false
  })), 2.6);
  halo.visible = false;
  scene.add(halo);
  function placeHalo(id) {
    const b = buildings.get(id);
    if (!b) return;
    halo.position.set(b.node.x, 2.6, b.node.y);
    halo.userData.base = b.w * 0.95;
    halo.visible = true;
  }

  // 有人作答時，在那棟樓底下擴散一圈光（答對綠、答錯紅）
  const bursts = [];
  const burstGeo = new THREE.RingGeometry(0.86, 1, 56);
  function spawnBurst(nodeId, ok) {
    const b = buildings.get(nodeId);
    if (!b) return;
    const m = flat(new THREE.Mesh(burstGeo, new THREE.MeshBasicMaterial({
      color: neon(ok ? '#4ADE80' : '#F87171', 2.6), transparent: true, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false
    })), 3);
    m.position.x = b.node.x;
    m.position.z = b.node.y;
    scene.add(m);
    bursts.push({ m, born: performance.now(), w: b.w });
  }

  // 依作答資料調整樓高與亮度（原本的 syncBuildings）
  function syncProgress(data) {
    const total = data ? data.students.length : 0;
    buildings.forEach((b, id) => {
      if (b.node.type !== 'sub') return;
      const nd = data && data.nodes[id];
      const done = doneCount(nd);
      const rate = total ? done / total : 0;
      b.targetH = nd ? 30 + 120 * rate : STYLE.subEmpty.h;
      b.targetGlow = nd ? 0.4 + 1.5 * rate : 0.25;
    });
  }

  // 後製：光暈（bloom）讓霓虹、窗戶與光點發光
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(DPR);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.6, 0.45, 0.86);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function update(dt, t) {
    buildings.forEach((b) => {
      if (Math.abs(b.targetH - b.h) > 0.1) {
        b.h += (b.targetH - b.h) * Math.min(1, dt * 3);
        b.mesh.scale.y = b.h;
        b.texs.forEach((tex) => { tex.repeat.y = b.h / 32; });
      }
      if (Math.abs(b.targetGlow - b.glow) > 0.005) {
        b.glow += (b.targetGlow - b.glow) * Math.min(1, dt * 2.5);
        b.side.emissiveIntensity = b.glow;
        b.roof.material.color.set(b.color).multiplyScalar(0.05 + 0.13 * b.glow);
      }
    });
    pulses.forEach((p) => {
      const k = ((t * p.speed) / p.len + p.offset) % 1;
      p.sp.position.copy(p.pa).lerp(p.pb, k).setY(6);
      p.sp.material.opacity = Math.sin(k * Math.PI);
    });
    plazaArcs.rotation.y = t * 0.15;
    if (beacon) beacon.scale.setScalar(1 + 0.3 * Math.sin(t * 3));
    if (halo.visible) {
      const s = halo.userData.base * (1 + 0.08 * Math.sin(t * 4));
      halo.scale.set(s, s, 1);
    }
    const nowMs = performance.now();
    for (let i = bursts.length - 1; i >= 0; i--) {
      const bu = bursts[i];
      const k = (nowMs - bu.born) / 1400;
      if (k >= 1) {
        scene.remove(bu.m);
        bu.m.material.dispose();
        bursts.splice(i, 1);
        continue;
      }
      const s = bu.w * (0.6 + 1.9 * k);
      bu.m.scale.set(s, s, 1);
      bu.m.material.opacity = 1 - k;
    }
  }

  return {
    buildings,
    labelY: (b) => b.h + 14,          // 標籤放在樓頂上方
    bubbleY: (b) => b.h + 60,         // 作答泡泡的起始高度
    placeHalo,
    spawnBurst,
    syncProgress,
    setNodeStates() { /* Neon City 不呈現學習狀態，維持原樣 */ },
    update,
    render: () => composer.render(),
    resize(w, h) { composer.setSize(w, h); }
  };
}
