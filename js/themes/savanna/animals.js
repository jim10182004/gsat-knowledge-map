// 草原動物：全部是 GLB，用 AnimationMixer 在 Idle／Walk／Run 之間平滑切換。
// 斑馬是 Quaternius CC0；獅子、長頸鹿、羚羊是 Sketchfab CC BY 4.0（來源見 assets/savanna/CREDITS.md）。
// 獅子、長頸鹿的 GLB 載入失敗時，退回程式產生的低多邊形版本（procedural-animals.js）。
// 行為：獅子巡邏、休息、偶爾衝刺；斑馬與羚羊成群移動、一起吃草、偶爾一起奔跑；長頸鹿慢慢走到樹下停很久。
// 只在中遠景（離中心 700～1500）活動，避開河流、陡坡與知識節點區。每一段路的目的地、速度、停留時間都是隨機的。
// 完成度高的類別方向，動物比較常去；還沒人作答的方向比較安靜（但不會完全沒有生命）。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { rng, lerp } from './util.js';
import { createProceduralAnimal } from './procedural-animals.js';

const BASE = 'assets/savanna/animals/';

// 物種設定（素材來源與授權見 assets/savanna/ASSETS.md 與 credits.html）
//   file：GLB 模型；procedural：用程式產生。兩個都有時先載 GLB，載入失敗才用程式產生的備案。
//   clips：Idle／Walk／Run（／rest）各自可用的動畫名稱，依序挑第一個存在的；
//          也可以寫 { from, to, fps, name } 從單一長動畫切出片段（有些模型把所有動作放在同一條時間軸）。
//   height：統一比例用的整體高度（場景單位，約 13 單位＝1 公尺，動物之間維持真實的相對大小）。
//   look：統一色調。recolor 依材質名稱換色；tint 乘上整體色調；rough 最低粗糙度（避免塑膠反光）。
//   yaw：模型正面不是朝 +Z 時的修正角度。
export const SPECIES = {
  zebra: {
    label: '斑馬', file: 'zebra.glb', height: 25, behavior: 'herd', herds: [5, 4], walk: 26, run: 95,
    clips: { idle: ['Armature|Idle'], walk: ['Armature|WalkSlow', 'Armature|Walk'], run: ['Armature|Run'] },
    look: { recolor: { White: '#ECE2CF', Black: '#2E2823' }, rough: 0.85 }
  },
  // 羚羊：Sketchfab「Low Poly Gazelle」（gameROYadvance，CC BY 4.0），作者自製的低多邊形瞪羚。
  // 2026-11-15 取代原本 planeta-elefante 的 Gazelle（該上傳者轉傳遊戲與付費素材，授權不可信）。
  // 只有待機、吃草、奔跑三段，沒有走路：移動時用放慢的奔跑當小跑（瞪羚本來就常跳躍小跑），
  // stride＝奔跑動畫原速時對應的移動速度，動畫速度依實際速度換算，腳步才不會滑。
  antelope: {
    label: '羚羊', file: 'antelope.glb', height: 15, behavior: 'herd', herds: [7, 5], walk: 48, run: 112,
    stride: 112, minTimeScale: 0.42,
    clips: { idle: ['Armature|Gazelle_Idle', 'Armature|Gazelle_eating', 'Armature|Gazelle_eating'], walk: ['Armature|GazelleRun'], run: ['Armature|GazelleRun'] },
    look: { rough: 0.85 }
  },
  // 獅子：Sketchfab「Lion Animated」（Zee，CC BY 4.0）。實際檔案只有一條 5 秒的示範動畫（Take 001），
  // 依姿勢相似度切出可循環的片段：走路 1–40 影格、奔跑 41–54 影格、低頭嗅聞 99–148 影格（來回播放）。
  // 檔案裡沒有站立待機與趴下休息，這兩種狀態都用低頭嗅聞代替。模型是母獅、沒有貼圖，顏色由 look.gradient 上色。
  // 載入失敗時退回程式產生的獅子（procedural）。
  lion: {
    label: '獅子', file: 'lion.glb', procedural: 'lion', height: 18, behavior: 'predator', count: 3, walk: 20, run: 120,
    clips: {
      walk: [{ name: 'walk', from: 1, to: 40, fps: 30 }],
      run: [{ name: 'run', from: 41, to: 54, fps: 30 }],
      idle: [{ name: 'sniff', from: 99, to: 148, fps: 30, pingpong: true }],
      rest: [{ name: 'sniff', from: 99, to: 148, fps: 30, pingpong: true }]
    },
    look: { base: '#FFFFFF', gradient: { low: '#D8B47C', high: '#A4652B', from: 0.25, to: 0.75 }, rough: 0.9, flat: true }
  },
  // 長頸鹿：Sketchfab「Reticulated Giraffe」（Animal Animator，CC BY 4.0）。原檔 58,915 面、9.4 MB，
  // 用 tools/slim_glb.mjs 減面到 9,277 面、貼圖縮到 512 px、刪掉沒用到的踢擊動畫、填補貼圖接縫 → 0.94 MB。
  // 待機時在「反芻」與「伸長脖子吃樹葉」之間隨機切換（長頸鹿會走到樹旁停下）。
  giraffe: {
    label: '長頸鹿', file: 'giraffe.glb', procedural: 'giraffe', height: 58, behavior: 'browser', count: 3, walk: 16, run: 70,
    clips: { idle: ['01_Idle_Ruminating', '04_Eat_Browsing'], walk: ['02_Walk'], run: ['03_Run_Gallop'] },
    look: { rough: 0.85, tint: '#F4E6D2' }   // 有貼圖的寫實模型用平滑著色（平面著色會讓花紋破碎）
  }
};

// 依名稱找動畫；{ from, to } 形式則從第一條（或指定 source）動畫切出片段
const pickClip = (clips, names) => names.map((n) => {
  if (typeof n === 'string') return THREE.AnimationClip.findByName(clips, n);
  const src = n.source ? THREE.AnimationClip.findByName(clips, n.source) : clips[0];
  if (!src) return null;
  const c = THREE.AnimationUtils.subclip(src, n.name || `${n.from}-${n.to}`, n.from, n.to, n.fps || 30);
  c.pingpong = !!n.pingpong;   // 不能無縫循環的慢動作：來回播放
  return c;
}).filter(Boolean);

// 沒有貼圖的模型：依高度上色（腹部淺、背部深），每個頂點加一點點明暗變化。只在載入時做一次，複製的動物共用幾何
function paintGradient(scene, g) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const h = box.max.y - box.min.y || 1;
  const low = new THREE.Color(g.low);
  const high = new THREE.Color(g.high);
  const c = new THREE.Color();
  const v = new THREE.Vector3();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const k = THREE.MathUtils.smoothstep((v.y - box.min.y) / h, g.from, g.to);
      c.copy(low).lerp(high, k).multiplyScalar(0.96 + 0.08 * Math.sin(i * 12.9898) ** 2);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    o.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  });
}

// 材質統一：換成標準材質、去掉金屬感、粗糙度拉高、依設定換色或整體調色、貼圖用 sRGB
const GRADE = new THREE.Color('#FFF4E2');   // 全部動物共用的暖色調（配合黃昏陽光）
function harmonize(src, look) {
  const m = src.isMeshStandardMaterial ? src.clone() : new THREE.MeshStandardMaterial({
    name: src.name, color: src.color ? src.color.clone() : new THREE.Color('#FFFFFF'), map: src.map || null,
    transparent: src.transparent, alphaTest: src.alphaTest, side: src.side
  });
  m.metalness = 0;
  m.roughness = Math.max(m.roughness ?? 1, look.rough ?? 0.8);
  m.envMap = null;
  if (look.base) m.color.set(look.base);
  if (look.recolor && look.recolor[src.name]) m.color.set(look.recolor[src.name]);
  if (look.flat) m.flatShading = true;          // 跟場景一樣的低多邊形切面感
  if (look.gradient) m.vertexColors = true;     // 顏色來自 paintGradient() 寫入的頂點色
  m.color.multiply(GRADE);
  if (look.tint) m.color.multiply(new THREE.Color(look.tint));
  if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 4; }
  return m;
}

export function buildAnimals(scene, world, trees, small) {
  const rnd = rng(777);
  const animals = [];
  const herds = [];
  let weights = null;   // 依類別完成度決定各方向的熱鬧程度
  let catAngles = [];

  // ── 找目的地：中遠景環帶、平地、不跨河 ──
  const okSpot = (x, z) => {
    const r = Math.hypot(x, z);
    if (r < 700 || r > 1500) return false;
    if (!world.isFree(x, z, { node: 220, path: 30, river: 45 })) return false;
    return world.heightAt(x, z) < 90;
  };
  const segmentOk = (ax, az, bx, bz) => {
    for (let i = 1; i <= 8; i++) {
      const k = i / 8;
      const x = lerp(ax, bx, k);
      const z = lerp(az, bz, k);
      if (Math.hypot(x, z) < 640) return false;
      const ri = world.riverInfo(x, z);
      if (ri.d < ri.w / 2 + 25) return false;
    }
    return true;
  };
  function pickAngle() {
    if (!weights || !catAngles.length) return rnd() * Math.PI * 2;
    const total = weights.reduce((a, b) => a + b, 0);
    let r = rnd() * total;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) return catAngles[i] + (rnd() - 0.5) * 1.3;
    }
    return rnd() * Math.PI * 2;
  }
  function waypoint(from, maxDist = 600) {
    for (let i = 0; i < 60; i++) {
      const a = i < 40 ? pickAngle() : rnd() * Math.PI * 2;
      const r = 720 + rnd() * 760;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (!okSpot(x, z)) continue;
      if (from && (Math.hypot(x - from.x, z - from.z) > maxDist || !segmentOk(from.x, from.z, x, z))) continue;
      return new THREE.Vector3(x, 0, z);
    }
    return from ? from.clone() : new THREE.Vector3(900, 0, -200);
  }

  // ── 單隻動物 ──
  function makeAnimal(sp, gltf, pos) {
    if (sp.def.procedural) {
      const proc = createProceduralAnimal(sp.def.procedural, Math.floor(rnd() * 1000));
      const holder = new THREE.Group();
      proc.object.scale.setScalar(sp.def.height / proc.height);
      holder.add(proc.object);
      holder.position.copy(pos);
      scene.add(holder);
      const a = {
        sp, holder, proc, actions: {}, current: null, mode: 'idle',
        pos: holder.position, heading: rnd() * Math.PI * 2, speed: 0,
        target: pos.clone(), timer: 2 + rnd() * 6, gait: 'idle', pace: 0.85 + rnd() * 0.3
      };
      holder.rotation.y = a.heading;
      return a;
    }
    const root = cloneSkinned(gltf.scene);
    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;   // 骨架動畫會讓包圍盒失準，避免動物被誤判出畫面而消失
        if (sp.mats) o.material = Array.isArray(o.material) ? o.material.map((m) => sp.mats.get(m.uuid) || m) : (sp.mats.get(o.material.uuid) || o.material);
      }
    });
    const holder = new THREE.Group();
    holder.add(root);
    root.scale.set(sp.scale, sp.scale * (sp.def.stretch || 1), sp.scale);
    if (sp.def.yaw) root.rotation.y = sp.def.yaw;
    if (sp.recenter) {
      root.position.set(sp.recenter.x * sp.scale, sp.recenter.y * sp.scale * (sp.def.stretch || 1), sp.recenter.z * sp.scale);
      if (sp.def.yaw) root.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), sp.def.yaw);
    }
    holder.position.copy(pos);
    scene.add(holder);
    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    Object.entries(sp.clipSets).forEach(([k, list]) => {
      actions[k] = list.map((c) => {
        const act = mixer.clipAction(c);
        if (c.pingpong) act.setLoop(THREE.LoopPingPong);
        return act;
      });
    });
    const a = {
      sp, holder, mixer, actions, current: null, mode: 'idle',
      pos: holder.position, heading: rnd() * Math.PI * 2, speed: 0,
      target: pos.clone(), timer: 2 + rnd() * 6, gait: 'idle',
      pace: 0.85 + rnd() * 0.3   // 每隻的步調不同
    };
    holder.rotation.y = a.heading;
    play(a, 'idle', 0);
    mixer.update(rnd() * 3);   // 錯開動畫相位
    return a;
  }
  function play(a, gait, fade = 0.45) {
    if (a.proc) { a.gait = gait; return; }   // 程式動物自己在 update 裡混合姿勢
    const list = a.actions[gait] && a.actions[gait].length ? a.actions[gait] : a.actions.idle;
    const next = list[Math.floor(rnd() * list.length)];
    if (next === a.current) return;
    next.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (a.current) a.current.fadeOut(fade);
    a.current = next;
    a.gait = gait;
  }

  // ── 行為 ──
  function steer(a, dt, dest, speed) {
    const dx = dest.x - a.pos.x;
    const dz = dest.z - a.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 4) { a.speed = lerp(a.speed, 0, Math.min(1, dt * 4)); return d; }
    const want = Math.atan2(dx, dz);
    let diff = want - a.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    a.heading += diff * Math.min(1, dt * 2.2);
    a.speed = lerp(a.speed, speed, Math.min(1, dt * 1.6));
    a.pos.x += Math.sin(a.heading) * a.speed * dt;
    a.pos.z += Math.cos(a.heading) * a.speed * dt;
    return d;
  }
  function separate(dt) {
    for (let i = 0; i < animals.length; i++) {
      for (let j = i + 1; j < animals.length; j++) {
        const p = animals[i].pos;
        const q = animals[j].pos;
        const dx = q.x - p.x;
        const dz = q.z - p.z;
        const d = Math.hypot(dx, dz) || 0.01;
        const min = (animals[i].sp.height + animals[j].sp.height) * 1.0;
        if (d < min) {
          const push = (min - d) * 0.5 * Math.min(1, dt * 4);
          p.x -= (dx / d) * push; p.z -= (dz / d) * push;
          q.x += (dx / d) * push; q.z += (dz / d) * push;
        }
      }
    }
  }
  function gaitFor(a) {
    const sp = a.sp.def;
    if (a.speed > sp.walk * 1.8) return 'run';
    if (a.speed > 3) return 'walk';
    return a.mode === 'rest' ? 'rest' : 'idle';
  }

  function updateHerd(h, dt) {
    h.timer -= dt;
    if (h.timer <= 0) {
      if (h.mode === 'graze') {
        h.mode = rnd() < 0.15 ? 'flee' : 'move';   // 偶爾整群受驚奔跑
        h.target = waypoint(h.center, h.mode === 'flee' ? 700 : 450);
        h.timer = h.mode === 'flee' ? 6 + rnd() * 3 : 40;
      } else {
        h.mode = 'graze';
        h.timer = 16 + rnd() * 30;   // 吃草停留久一點，畫面才不會一直在走
      }
    }
    // 群的中心慢慢往目的地移動
    const sp = h.members[0].sp.def;
    const v = h.mode === 'flee' ? sp.run * 0.9 : h.mode === 'move' ? sp.walk : 0;
    const dx = h.target.x - h.center.x;
    const dz = h.target.z - h.center.z;
    const d = Math.hypot(dx, dz);
    if (v && d > 10) {
      h.center.x += (dx / d) * v * dt;
      h.center.z += (dz / d) * v * dt;
    } else if (h.mode !== 'graze' && d <= 10) {
      h.mode = 'graze';
      h.timer = 16 + rnd() * 30;   // 吃草停留久一點，畫面才不會一直在走
    }
    h.members.forEach((a, i) => {
      // 每隻在群裡有自己的位置；吃草時偶爾換個小位置
      if (h.mode === 'graze' && rnd() < dt * 0.05) a.offset.set((rnd() - 0.5) * 120, 0, (rnd() - 0.5) * 120);
      const dest = h.center.clone().add(a.offset);
      const lag = a.pos.distanceTo(dest);
      const speed = h.mode === 'flee' ? sp.run * a.pace : lag > 30 ? sp.walk * 1.5 * a.pace : lag > 6 ? sp.walk * a.pace : 0;
      steer(a, dt, dest, speed);
      a.mode = h.mode === 'graze' ? 'idle' : 'move';
    });
  }

  function updateSolo(a, dt) {
    const sp = a.sp.def;
    a.timer -= dt;
    if (a.timer <= 0) {
      const r = rnd();
      if (sp.behavior === 'predator') {
        // 獅子：巡邏 55%、休息 30%、衝刺 15%
        if (r < 0.3) { a.mode = 'rest'; a.timer = 15 + rnd() * 25; }
        else if (r < 0.45) { a.mode = 'sprint'; a.target = waypoint(a.pos, 500); a.timer = 5 + rnd() * 3; }
        else { a.mode = 'patrol'; a.target = waypoint(a.pos, 420); a.timer = 30; }
      } else {
        // 長頸鹿：慢慢走到一棵樹旁，停很久；偶爾（約 1/8）小跑一段
        if (a.mode === 'walk' || a.mode === 'sprint') { a.mode = 'idle'; a.timer = 14 + rnd() * 26; }
        else if (r < 0.12) { a.mode = 'sprint'; a.target = waypoint(a.pos, 420); a.timer = 9; }
        else {
          const near = trees.spots.filter((t) => Math.hypot(t.x - a.pos.x, t.z - a.pos.z) < 520 && okSpot(t.x, t.z) && segmentOk(a.pos.x, a.pos.z, t.x, t.z));
          const t = near.length ? near[Math.floor(rnd() * near.length)] : null;
          a.target = t ? new THREE.Vector3(t.x + 18, 0, t.z + 12) : waypoint(a.pos, 380);
          a.mode = 'walk';
          a.timer = 45;
        }
      }
    }
    let speed = 0;
    if (a.mode === 'patrol' || a.mode === 'walk') speed = sp.walk * a.pace;
    if (a.mode === 'sprint') speed = sp.run * a.pace;
    const d = steer(a, dt, a.target, speed);
    if (speed && d < 6) {   // 到了：獅子休息、長頸鹿停下來
      a.mode = sp.behavior === 'predator' ? 'rest' : 'idle';
      a.timer = sp.behavior === 'predator' ? 10 + rnd() * 20 : 14 + rnd() * 26;
    }
  }

  // ── 載入模型 ──
  const loader = new GLTFLoader();
  const ready = Promise.all(Object.entries(SPECIES).map(([key, def]) => new Promise((resolve) => {
    if (!def.file) { resolve({ key, def, gltf: null }); return; }
    loader.load(BASE + def.file, (gltf) => resolve({ key, def: { ...def, procedural: null }, gltf }), undefined, (err) => {
      console.warn(`動物模型載入失敗：${def.file}`, err);
      resolve(def.procedural ? { key, def: { ...def, file: null }, gltf: null } : null);   // 有程式產生的備案就用備案
    });
  }))).then((list) => {
    list.filter(Boolean).forEach(({ key, def, gltf }) => {
      const sp = { key, def, height: def.height, scale: 1, clipSets: {} };
      if (gltf) {
        gltf.scene.updateMatrixWorld(true);
        // precise：用骨架套用後的頂點計算包圍盒（有些模型的網格比例很小、而且離原點很遠）
        const box = new THREE.Box3().setFromObject(gltf.scene, true);
        const h = box.max.y - box.min.y || 1;
        sp.scale = def.height / h / (def.stretch || 1);
        // 統一擺放：腳底貼地、水平置中在原點（不同來源的模型原點位置不一樣）
        sp.recenter = new THREE.Vector3(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
        Object.entries(def.clips).forEach(([k, names]) => { sp.clipSets[k] = pickClip(gltf.animations, names); });
        if (def.look && def.look.gradient) paintGradient(gltf.scene, def.look.gradient);
        // 統一材質：每個物種共用一組調整過的材質（不同來源的模型看起來才像同一個世界）
        sp.mats = new Map();
        gltf.scene.traverse((o) => {
          if (!o.isMesh) return;
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
            if (!sp.mats.has(m.uuid)) sp.mats.set(m.uuid, harmonize(m, def.look || {}));   // 用 uuid：有些模型的材質沒有名字
          });
        });
      }
      const scaleN = (n) => (small ? Math.max(1, Math.round(n * 0.6)) : n);
      if (def.behavior === 'herd') {
        def.herds.forEach((size) => {
          const center = waypoint(null);
          const h = { center, target: center.clone(), mode: 'graze', timer: 4 + rnd() * 12, members: [] };
          for (let i = 0; i < scaleN(size); i++) {
            const off = new THREE.Vector3((rnd() - 0.5) * 120, 0, (rnd() - 0.5) * 120);
            const a = makeAnimal(sp, gltf, center.clone().add(off));
            a.offset = off;
            h.members.push(a);
            animals.push(a);
          }
          herds.push(h);
        });
      } else {
        for (let i = 0; i < scaleN(def.count); i++) {
          const a = makeAnimal(sp, gltf, waypoint(null));
          a.mode = 'idle';
          animals.push(a);
        }
      }
    });
  });

  return {
    ready,
    animals,
    herds,   // 開發測試用（例如觸發整群受驚奔跑）
    // 類別方向與完成度：weights 越高，動物越常往那個方向去
    setActivity(angles, rates) {
      catAngles = angles;
      weights = rates.map((r) => 0.35 + 1.3 * r);
    },
    update(dt, camPos) {
      if (!animals.length) return;
      herds.forEach((h) => updateHerd(h, dt));
      animals.forEach((a) => { if (!a.offset) updateSolo(a, dt); });
      separate(dt);
      animals.forEach((a) => {
        a.pos.y = world.heightAt(a.pos.x, a.pos.z) - 0.5;
        a.holder.rotation.y = a.heading;
        const g = gaitFor(a);
        if (g !== a.gait) play(a, g);
        // 走路／奔跑的動畫速度跟著實際移動速度，腳步才不會滑
        if (a.current) {
          const sd = a.sp.def;
          const base = g === 'idle' || g === 'rest' ? 0 : sd.stride || (g === 'run' ? sd.run : sd.walk);
          a.current.timeScale = base ? THREE.MathUtils.clamp(a.speed / base, sd.minTimeScale || 0.6, 1.4) : 1;
        }
        // 很遠的動物降低動畫更新頻率（省 CPU）
        const far = camPos && a.pos.distanceTo(camPos) > 2400;
        a.skip = far ? (a.skip || 0) + dt : 0;
        const step = !far ? dt : a.skip > 0.1 ? a.skip : 0;
        if (step) {
          if (a.proc) a.proc.update(step, a.gait, a.speed);
          else a.mixer.update(step);
          if (far) a.skip = 0;
        }
      });
    },
    stats() {
      const by = {};
      animals.forEach((a) => {
        const k = a.sp.key;
        by[k] = by[k] || { count: 0, gaits: {} };
        by[k].count += 1;
        by[k].gaits[a.gait] = (by[k].gaits[a.gait] || 0) + 1;
      });
      return by;
    }
  };
}
