import * as THREE from 'three';

const CANYON = {
  zenith: '#779ab2', horizon: '#f6c18a', fog: '#d2a98d', sun: '#fff0c8', shade: '#9a6b5d',
  ground: ['#ae7550', '#d6a16d'], high: '#a55840', track: '#e8b883',
  hills: [[-1320,-480,670,490,215], [1160,-1320,860,420,295], [50,-1680,760,410,250],
    [1480,285,415,670,190], [-1370,1020,715,460,190]]
};
const FOREST = {
  zenith: '#6289a7', horizon: '#d6e7d4', fog: '#adc7c0', sun: '#fff5d9', shade: '#526d5b',
  ground: ['#42634f', '#7f9670'], high: '#8b9a93', track: '#b4a986',
  hills: [[-1390,-970,650,670,310], [-540,-1580,710,540,285], [400,-2110,1000,600,520],
    [1510,-1430,690,780,365], [-1240,950,550,720,145]]
};

function seededRandom() {
  let seed = 59281;
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function buildTerrain(scene, lay, nodeById, canyon, small, viewpoints) {
  const colors = canyon ? CANYON : FOREST;
  const rnd = seededRandom();
  const lightDirection = new THREE.Vector3(-0.64, 0.52, -0.46).normalize();
  scene.fog = new THREE.Fog(colors.fog, 1550, 5300);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(7600, 28, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      zenith: { value: new THREE.Color(colors.zenith) },
      horizon: { value: new THREE.Color(colors.horizon) },
      sun: { value: new THREE.Color(colors.sun) },
      lightDirection: { value: lightDirection }
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 direction;
      uniform vec3 zenith, horizon, sun, lightDirection;
      void main() {
        vec3 ray = normalize(direction);
        float rim = smoothstep(0.0, 0.74, ray.y);
        float towardSun = max(dot(ray, lightDirection), 0.0);
        vec3 color = mix(horizon, zenith, rim);
        color = mix(color, sun, 0.33 * pow(towardSun, 7.0) + 0.62 * smoothstep(0.99956, 0.99977, towardSun));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -1;
  scene.add(sky);
  scene.add(new THREE.HemisphereLight(colors.horizon, colors.shade, 1.65));
  const sun = new THREE.DirectionalLight(colors.sun, 2.05);
  sun.position.copy(lightDirection).multiplyScalar(1200);
  scene.add(sun);

  function lakeDistance(x, z) {
    return Math.hypot((x - 1320) / 610, (z - 40 + 125 * Math.sin(x * 0.0027)) / 1090);
  }

  function heightAt(x, z) {
    const radius = Math.hypot(x, z);
    const edge = THREE.MathUtils.smoothstep(radius, 715, 1080);
    const waves = 18 * Math.sin(x * 0.006 + z * 0.003) + 12 * Math.cos(z * 0.008);
    let h = (12 + waves) * edge;
    for (const [cx, cz, sx, sz, peak] of colors.hills) {
      const d = Math.hypot((x - cx + 24 * Math.sin(z * 0.012)) / sx, (z - cz) / sz);
      const slope = canyon ? 1 - THREE.MathUtils.smoothstep(d, 0.14, 1.23) : Math.max(0, 1.05 - d) ** 1.55;
      const ledges = canyon ? slope + 0.034 * Math.sin(slope * 32) * Math.sin(slope * Math.PI) : slope;
      h += edge * peak * ledges;
    }
    if (!canyon) h -= 82 * (1 - THREE.MathUtils.smoothstep(lakeDistance(x, z), 0.70, 1.08));
    return h;
  }

  const plain = new THREE.Color(colors.ground[0]), soil = new THREE.Color(colors.ground[1]);
  const high = new THREE.Color(colors.high), shade = new THREE.Color(colors.shade);
  const terrain = new THREE.PlaneGeometry(6800, 6800, small ? 114 : 156, small ? 114 : 156);
  terrain.rotateX(-Math.PI / 2);
  const vertices = terrain.attributes.position;
  const rgb = new Float32Array(vertices.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), z = vertices.getZ(i), h = heightAt(x, z);
    vertices.setY(i, h);
    const variation = 0.47 + 0.19 * Math.sin(x * 0.014 + z * 0.009) + 0.19 * Math.cos(z * 0.018) + rnd() * 0.13;
    color.copy(plain).lerp(soil, variation);
    color.lerp(high, THREE.MathUtils.smoothstep(h, 65, 295) * 0.9);
    if (canyon && h > 65) color.lerp(shade, (0.5 + 0.5 * Math.cos(h * 0.38)) * 0.32);
    color.toArray(rgb, i * 3);
  }
  terrain.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  terrain.computeVertexNormals();
  scene.add(new THREE.Mesh(terrain, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.94 })));

  let waterMaterial;
  if (!canyon) {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(2400, 3450, 36, 36), new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, fogColor: { value: new THREE.Color(colors.fog) } },
      vertexShader: `
        varying vec3 world;
        void main() {
          world = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
        }`,
      fragmentShader: `
        varying vec3 world;
        uniform float time;
        uniform vec3 fogColor;
        void main() {
          float r = length(vec2((world.x - 1320.0) / 610.0, (world.z - 40.0 + 125.0 * sin(world.x * 0.0027)) / 1090.0));
          if (r > 1.06) discard;
          float ripple = sin(world.x * 0.05 + sin(world.z * 0.024) + time * 0.7);
          float glint = pow(max(0.0, sin(world.z * 0.18 + ripple + time * 1.2)), 12.0);
          vec3 color = mix(vec3(0.055, 0.23, 0.24), vec3(0.20, 0.47, 0.42), 0.55 + ripple * 0.16);
          color += glint * 0.065;
          color = mix(color, fogColor, smoothstep(1550.0, 5300.0, distance(world, cameraPosition)));
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`
    }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(1350, -15, 30);
    scene.add(water);
    waterMaterial = water.material;
  }

  const paths = [];
  for (const [a, b] of lay.edges) {
    const start = nodeById.get(a), end = nodeById.get(b);
    const dx = end.x - start.x, dz = end.y - start.y;
    const length = Math.hypot(dx, dz);
    const width = start.type === 'center' ? 20 : 12;
    const nx = -dz * width / length, nz = dx * width / length;
    paths.push(start.x + nx, 1, start.y + nz, start.x - nx, 1, start.y - nz, end.x + nx, 1, end.y + nz,
      end.x + nx, 1, end.y + nz, start.x - nx, 1, start.y - nz, end.x - nx, 1, end.y - nz);
  }
  const trails = new THREE.BufferGeometry();
  trails.setAttribute('position', new THREE.Float32BufferAttribute(paths, 3));
  scene.add(new THREE.Mesh(trails, new THREE.MeshBasicMaterial({ color: colors.track, side: THREE.DoubleSide })));

  const propGeo = canyon ? new THREE.DodecahedronGeometry(1, 0) : new THREE.ConeGeometry(1, 1, 7);
  const total = small ? 165 : 285;
  const props = new THREE.InstancedMesh(propGeo, new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 }), total);
  const trunks = canyon ? null : new THREE.InstancedMesh(new THREE.CylinderGeometry(0.8, 1, 1, 6),
    new THREE.MeshStandardMaterial({ color: '#594535', roughness: 1 }), total);
  const transform = new THREE.Object3D();
  const colorsNear = canyon ? ['#a65f45', '#bd7f53', '#d79a66', '#95634c'] : ['#315849', '#426b51', '#557a57', '#648465'];
  let count = 0;
  for (let i = 0; i < total * 5 && count < total; i++) {
    const angle = rnd() * Math.PI * 2;
    const radius = 410 + rnd() * 2020;
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
    const h = heightAt(x, z);
    if (lay.nodes.some((node) => Math.hypot(node.x - x, node.y - z) < 105)) continue;
    if (viewpoints.some(({ cam }) => Math.hypot(cam[0] - x, cam[2] - z) < 150)) continue;
    if (!canyon && lakeDistance(x, z) < 1.13) continue;
    const size = radius < 740 ? 12 + rnd() * 15 : 20 + rnd() * (canyon ? 69 : 55);
    transform.position.set(x, h + size * (canyon ? 0.34 : 0.87), z);
    transform.scale.set(size * (canyon ? 1 : 0.42), size * (canyon ? 0.63 : 1.38), size * (canyon ? 0.82 : 0.42));
    transform.rotation.y = rnd() * Math.PI;
    transform.updateMatrix();
    props.setMatrixAt(count, transform.matrix);
    props.setColorAt(count, new THREE.Color(colorsNear[count % colorsNear.length]));
    if (trunks) {
      transform.position.y = h + size * 0.22;
      transform.scale.set(size * 0.07, size * 0.48, size * 0.07);
      transform.updateMatrix();
      trunks.setMatrixAt(count, transform.matrix);
    }
    count++;
  }
  props.count = count;
  scene.add(props);
  if (trunks) {
    trunks.count = count;
    scene.add(trunks);
  }
  return {
    // Keep walking cameras above the water surface along the shore.
    groundAt: (x, z) => Math.max(heightAt(x, z), canyon ? -Infinity : -13),
    update(t) { if (waterMaterial) waterMaterial.uniforms.time.value = t; },
    setViewMode(mode) { scene.fog.near = mode === 'explore' ? 760 : 1550; }
  };
}
