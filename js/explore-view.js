// 探索視角：在「地圖總覽」之外，提供貼近地面的低角度鏡頭，可以欣賞天空、遠山、森林與動物。
// 操作：拖曳轉動視角、右鍵拖曳（或兩指）平移、滾輪拉近拉遠、WASD／方向鍵走動、Shift 加速。
// 鏡頭跟目標點都會貼著地形高度，不會鑽到地底；離開探索視角時恢復原本的總覽限制。
// 主題提供 cameraSetup.explore = { eye, viewpoints: [{ name, cam: [x, 離地高, z], look: [x, 離地高, z] }], ... }
// 以及 groundAt(x, z)；主題的 setViewMode(mode) 可以跟著調整霧、陰影範圍等。
import * as THREE from 'three';

export function createExploreView({ camera, controls, setup, groundAt, flyTo, isFlying, onMode }) {
  const cfg = Object.assign({
    eye: 24, minDistance: 60, maxDistance: 620, minPolarAngle: 0.9, maxPolarAngle: 1.5,
    speed: 170, radius: 2500
  }, setup);
  const overview = {
    minDistance: controls.minDistance, maxDistance: controls.maxDistance,
    minPolarAngle: controls.minPolarAngle, maxPolarAngle: controls.maxPolarAngle,
    screenSpacePanning: controls.screenSpacePanning
  };
  let mode = 'overview';
  let vp = -1;
  const keys = new Set();
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const move = new THREE.Vector3();

  const typing = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable;
  addEventListener('keydown', (e) => {
    if (mode !== 'explore' || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) {
      keys.add(k);
      if (k.startsWith('arrow')) e.preventDefault();
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  const abs = ([x, y, z]) => new THREE.Vector3(x, groundAt(x, z) + y, z);

  function goViewpoint(i) {
    const list = cfg.viewpoints;
    vp = ((i % list.length) + list.length) % list.length;
    const v = list[vp];
    flyTo(abs(v.cam), abs(v.look), 0.7);
    return v.name;
  }

  function setMode(next, { home } = {}) {
    if (next === mode) return;
    mode = next;
    if (mode === 'explore') {
      Object.assign(controls, {
        minDistance: cfg.minDistance, maxDistance: cfg.maxDistance,
        minPolarAngle: cfg.minPolarAngle, maxPolarAngle: cfg.maxPolarAngle, screenSpacePanning: false
      });
      goViewpoint(vp < 0 ? 0 : vp);
    } else {
      keys.clear();
      Object.assign(controls, overview);
      if (home) flyTo(home.cam, home.target, 0.8);
    }
    onMode(mode);
  }

  // 每幀：鍵盤移動＋貼地（飛行動畫進行中不干涉）
  function update(dt) {
    if (mode !== 'explore' || isFlying()) return;
    const t = controls.target;
    const c = camera.position;
    if (keys.size) {
      fwd.set(t.x - c.x, 0, t.z - c.z).normalize();
      right.set(-fwd.z, 0, fwd.x);
      move.set(0, 0, 0);
      if (keys.has('w') || keys.has('arrowup')) move.add(fwd);
      if (keys.has('s') || keys.has('arrowdown')) move.sub(fwd);
      if (keys.has('d') || keys.has('arrowright')) move.add(right);
      if (keys.has('a') || keys.has('arrowleft')) move.sub(right);
      if (move.lengthSq()) {
        move.normalize().multiplyScalar(cfg.speed * (keys.has('shift') ? 2.4 : 1) * dt);
        t.add(move);
        c.add(move);
      }
    }
    // 不要走出世界
    const r = Math.hypot(t.x, t.z);
    if (r > cfg.radius) {
      const k = cfg.radius / r;
      const dx = t.x * k - t.x;
      const dz = t.z * k - t.z;
      t.x += dx; t.z += dz; c.x += dx; c.z += dz;
    }
    // 目標點維持在離地 eye 的高度（平滑跟隨地形起伏）；鏡頭不低於地面
    const ty = groundAt(t.x, t.z) + cfg.eye;
    t.y += (ty - t.y) * Math.min(1, dt * 6);
    const floor = groundAt(c.x, c.z) + 8;
    if (c.y < floor) c.y = floor;
  }

  return {
    get mode() { return mode; },
    setMode,
    nextViewpoint: () => goViewpoint(vp + 1),
    // 探索時聚焦節點：距離收近、維持低角度
    focusDistance: (d) => Math.min(d, cfg.maxDistance * 0.85),
    update
  };
}
