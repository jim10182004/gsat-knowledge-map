// 鳥群：幾群剪影般的小鳥在草原上空盤旋。拍翅在著色器裡算，所有鳥一次畫完。
import * as THREE from 'three';
import { rng, TIME } from './util.js';

function birdGeometry() {
  // 身體一個細長三角形＋左右兩片翅膀；aWing 標記翅膀尖端（拍翅只動翅膀）
  const pos = [
    0, 0, 1.6, -0.25, 0, -1.2, 0.25, 0, -1.2,          // 身體
    -0.2, 0, 0.5, -2.6, 0, -0.4, -0.2, 0, -0.6,        // 左翅
    0.2, 0, 0.5, 0.2, 0, -0.6, 2.6, 0, -0.4            // 右翅
  ];
  const wing = [0, 0, 0, 0, 1, 0, 0, 0, 1];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  g.computeVertexNormals();
  return g;
}

export function buildBirds(scene, small) {
  const rnd = rng(919);
  const FLOCKS = small ? 2 : 3;
  const PER = 7;
  const flocks = [];
  for (let f = 0; f < FLOCKS; f++) {
    const a = rnd() * Math.PI * 2;
    const r = 500 + rnd() * 700;
    flocks.push({
      cx: Math.cos(a) * r, cz: Math.sin(a) * r, radius: 260 + rnd() * 260, height: 280 + rnd() * 180,
      speed: (0.05 + rnd() * 0.05) * (rnd() < 0.5 ? 1 : -1), phase: rnd() * Math.PI * 2,
      drift: { x: (rnd() - 0.5) * 8, z: (rnd() - 0.5) * 8 },
      offsets: Array.from({ length: PER }, (_, i) => {
        const row = Math.ceil(i / 2);
        const side = i === 0 ? 0 : i % 2 ? -1 : 1;
        return new THREE.Vector3(side * row * 12 + (rnd() - 0.5) * 4, (rnd() - 0.5) * 8, -row * 11 + (rnd() - 0.5) * 4);
      }),
      flap: Array.from({ length: PER }, () => rnd() * 6)
    });
  }
  const mat = new THREE.MeshBasicMaterial({ color: '#3B3128', side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = TIME;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nattribute float aWing;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = 0.0;
        #ifdef USE_INSTANCING
          ph = instanceMatrix[3].x * 0.05 + instanceMatrix[3].z * 0.07;
        #endif
        transformed.y += aWing * sin(uTime * 7.0 + ph) * 1.6;`);
  };
  const N = FLOCKS * PER;
  const mesh = new THREE.InstancedMesh(birdGeometry(), mat, N);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const s = new THREE.Vector3(4, 4, 4);
  return {
    update(t, dt) {
      flocks.forEach((fl, fi) => {
        // 盤旋中心慢慢漂移，超出範圍就往回
        fl.cx += fl.drift.x * dt;
        fl.cz += fl.drift.z * dt;
        if (Math.hypot(fl.cx, fl.cz) > 1500) { fl.drift.x *= -1; fl.drift.z *= -1; }
        const ang = fl.phase + t * fl.speed;
        const lead = new THREE.Vector3(fl.cx + Math.cos(ang) * fl.radius, fl.height + Math.sin(t * 0.3 + fi) * 25, fl.cz + Math.sin(ang) * fl.radius);
        const dir = new THREE.Vector3(-Math.sin(ang) * Math.sign(fl.speed), 0, Math.cos(ang) * Math.sign(fl.speed));
        const heading = Math.atan2(dir.x, dir.z);
        q.setFromAxisAngle(up, heading);
        const bank = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.25 * Math.sign(fl.speed));
        q.multiply(bank);
        fl.offsets.forEach((off, i) => {
          const o = off.clone().applyAxisAngle(up, heading);
          o.y += Math.sin(t * 1.3 + fl.flap[i]) * 3;
          m4.compose(lead.clone().add(o), q, s);
          mesh.setMatrixAt(fi * PER + i, m4);
        });
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
