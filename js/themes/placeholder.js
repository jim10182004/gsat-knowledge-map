// 開發用測試場景：刻意做得很陽春，只用來驗證「主題切換」與「學習狀態」能正確接到節點上。
// 不是正式美術（正式的 Savanna World 在第 1～2 階段製作）。網址加 ?theme=placeholder&dev=1 開啟。
import * as THREE from 'three';

export const id = 'placeholder';
export const label = '測試場景（開發用）';

export const cameraSetup = {
  fov: 42, near: 1, far: 7000,
  home: [170, 760, 940],
  target: [170, 0, 60],
  start: [170, 900, 1200],
  controls: { maxPolarAngle: 1.32, minDistance: 120, maxDistance: 1900 }
};

// 四種學習狀態的顏色（只在這個測試場景用）
const STATE_COLORS = { none: '#9CA3AF', insufficient: '#60A5FA', good: '#22C55E', review: '#F97316' };

export function build(ctx) {
  const { renderer, scene, camera, lay, nodeById, P, pickables } = ctx;
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = THREE.NoToneMapping;
  scene.background = new THREE.Color('#DCE7F2');
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#8A9A7A', 2.2));

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4400, 4400), new THREE.MeshLambertMaterial({ color: '#C9D6B8' }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const lineMat = new THREE.LineBasicMaterial({ color: '#7C8B99' });
  lay.edges.forEach(([a, b]) => {
    const geo = new THREE.BufferGeometry().setFromPoints([P(nodeById.get(a)).setY(1), P(nodeById.get(b)).setY(1)]);
    scene.add(new THREE.Line(geo, lineMat));
  });

  const SIZE = { center: { w: 90, h: 70 }, category: { w: 60, h: 45 }, sub: { w: 36, h: 24 } };
  const geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 20).translate(0, 0.5, 0);
  const buildings = new Map();
  lay.nodes.forEach((n) => {
    const st = SIZE[n.type];
    const color = n.type === 'sub' ? STATE_COLORS.none : '#64748B';
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
    mesh.position.copy(P(n));
    mesh.scale.set(st.w, st.h, st.w);
    mesh.userData = { kind: 'building', id: n.raw.id };
    scene.add(mesh);
    pickables.push(mesh);
    buildings.set(n.raw.id, { mesh, node: n, h: st.h, w: st.w, color: n.type === 'sub' ? '#475569' : '#334155' });
  });

  const halo = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color: '#111827', side: THREE.DoubleSide }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 1.5;
  halo.visible = false;
  scene.add(halo);

  const bursts = [];
  return {
    buildings,
    labelY: (b) => b.h + 14,
    bubbleY: (b) => b.h + 60,
    placeHalo(nodeId) {
      const b = buildings.get(nodeId);
      if (!b) return;
      halo.position.set(b.node.x, 1.5, b.node.y);
      halo.scale.setScalar(b.w * 0.95);
      halo.visible = true;
    },
    spawnBurst(nodeId, ok) {
      const b = buildings.get(nodeId);
      if (!b) return;
      const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), new THREE.MeshBasicMaterial({
        color: ok ? '#16A34A' : '#DC2626', transparent: true, side: THREE.DoubleSide
      }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(b.node.x, 2, b.node.y);
      scene.add(m);
      bursts.push({ m, born: performance.now(), w: b.w });
    },
    syncProgress() { /* 測試場景不看完成率，只看學習狀態 */ },
    setNodeStates(states) {
      buildings.forEach((b, nid) => {
        if (b.node.type !== 'sub') return;
        b.mesh.material.color.set(STATE_COLORS[states.get(nid) || 'none']);
      });
    },
    update() {
      const now = performance.now();
      for (let i = bursts.length - 1; i >= 0; i--) {
        const k = (now - bursts[i].born) / 1400;
        if (k >= 1) {
          scene.remove(bursts[i].m);
          bursts[i].m.geometry.dispose();
          bursts[i].m.material.dispose();
          bursts.splice(i, 1);
          continue;
        }
        bursts[i].m.scale.setScalar(bursts[i].w * (0.6 + 1.9 * k));
        bursts[i].m.material.opacity = 1 - k;
      }
    },
    render: () => renderer.render(scene, camera),
    resize() {}
  };
}
