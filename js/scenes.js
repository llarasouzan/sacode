// Os três mundos dentro do vidro, montados só com formas simples.
import * as THREE from 'three';

export const GROUND_RADIUS = 1.75;
export const groundAt = (r) => -0.95 + 0.22 * (1 - (r / GROUND_RADIUS) ** 2);

export const SCENES = {
  vila: { name: 'Vila', sky: ['#0b1c4d', '#3f6fb5'], stars: 1, ground: '#f3f7ff', build: village },
  floresta: { name: 'Floresta', sky: ['#062a3a', '#2f8f8c'], stars: 1, ground: '#e9f4fb', build: forest },
  praia: { name: 'Praia', sky: ['#2f7fc0', '#ffb27a'], stars: 0, ground: '#f3cf8e', build: beach },
};

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...extra });
const glow = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, typeof material === 'string' ? mat(material) : material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = !mesh.material.isMeshBasicMaterial;
  parent.add(mesh);
  return mesh;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r) => new THREE.IcosahedronGeometry(r, 2);
const cone = (r, h, n = 9) => new THREE.ConeGeometry(r, h, n);
const tube = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);

function group(parent, x, z, rotation = 0, lift = 0) {
  const g = new THREE.Group();
  g.position.set(x, groundAt(Math.hypot(x, z)) + lift, z);
  g.rotation.y = rotation;
  parent.add(g);
  return g;
}

function pine(parent, x, z, size, color = '#1f6b4a') {
  const g = group(parent, x, z, x * 7);
  g.scale.setScalar(size);
  add(g, tube(0.05, 0.06, 0.2), '#6b4227', 0, 0.08, 0);
  [[0.34, 0.42, 0.32], [0.27, 0.38, 0.56], [0.19, 0.34, 0.79]].forEach(([r, h, y]) => {
    add(g, cone(r, h), color, 0, y, 0);
    add(g, cone(r * 0.55, h * 0.5), '#ffffff', 0, y + h * 0.27, 0);
  });
  return g;
}

/** Luzinhas em espiral, em dois grupos que piscam alternados. */
function lights(parent, count, place, animate) {
  const colors = ['#ffd257', '#ff5a4e', '#7fe0ff', '#ff9bd2'];
  const sets = [[], []];
  for (let i = 0; i < count; i++) {
    const [x, y, z] = place(i / (count - 1));
    sets[i % 2].push(add(parent, ball(0.022), glow(colors[i % 4]), x, y, z));
  }
  animate.push((t) => sets.forEach((set, k) => {
    const s = 0.85 + 0.45 * Math.sin(t * 2.4 + k * Math.PI);
    set.forEach((m) => m.scale.setScalar(s));
  }));
}

function star(parent, y, animate) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.045 : 0.11;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const mesh = add(parent, new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }), glow('#ffd95e'), 0, y, 0);
  mesh.geometry.translate(0, 0, -0.015);
  animate.push((t) => { mesh.rotation.y = t * 0.8; });
}

function house(parent, x, z, rotation, color, w = 0.42, h = 0.32, d = 0.36) {
  const g = group(parent, x, z, rotation, -0.03);
  add(g, box(w, h, d), color, 0, h / 2, 0);
  const roof = new THREE.Shape([new THREE.Vector2(-w * 0.62, 0), new THREE.Vector2(w * 0.62, 0), new THREE.Vector2(0, w * 0.55)]);
  const geometry = new THREE.ExtrudeGeometry(roof, { depth: d * 1.15, bevelEnabled: false });
  geometry.translate(0, 0, -d * 0.575);
  add(g, geometry, '#fdfeff', 0, h, 0);
  add(g, box(0.07, 0.2, 0.07), '#8d4a37', w * 0.25, h + w * 0.42, -d * 0.2);
  for (const side of [-1, 1]) add(g, box(0.08, 0.1, 0.01), glow('#ffcf66'), side * w * 0.27, h * 0.58, d / 2 + 0.004);
  add(g, box(0.09, 0.17, 0.012), '#5a2c17', 0, 0.085, d / 2 + 0.004);
  return g;
}

function snowman(parent, x, z, rotation, color, hat) {
  const g = group(parent, x, z, rotation);
  add(g, ball(0.15), color, 0, 0.12, 0);
  add(g, ball(0.105), color, 0, 0.32, 0);
  add(g, ball(0.075), color, 0, 0.47, 0);
  for (const s of [-1, 1]) {
    add(g, ball(0.012), '#222222', s * 0.028, 0.49, 0.066);
    const arm = add(g, tube(0.008, 0.008, 0.2), '#6b4227', s * 0.17, 0.36, 0);
    arm.rotation.z = -s * 1.05;
  }
  const nose = add(g, cone(0.016, 0.09, 6), '#ff8a2a', 0, 0.47, 0.11);
  nose.rotation.x = Math.PI / 2;
  if (hat) santaHat(g, 0, 0.53, 0, 0.075);
  return g;
}

function santaHat(parent, x, y, z, r) {
  add(parent, new THREE.TorusGeometry(r, r * 0.28, 6, 14), '#ffffff', x, y, z).rotation.x = Math.PI / 2;
  add(parent, cone(r, r * 2.1, 12), '#d8261d', x, y + r * 1.05, z).rotation.z = -0.15;
  add(parent, ball(r * 0.32), '#ffffff', x + r * 0.35, y + r * 2.1, z);
}

function bigTree(parent, animate, x = 0, z = 0, size = 1.35) {
  const g = pine(parent, x, z, size, '#17734a');
  lights(g, 34, (t) => {
    const r = 0.33 * (1 - t) + 0.05;
    const a = t * Math.PI * 9;
    return [Math.cos(a) * r, 0.2 + t * 0.72, Math.sin(a) * r];
  }, animate);
  star(g, 1.05, animate);
}

function village(root, animate) {
  bigTree(root, animate, 0, -0.1);
  house(root, -0.78, -0.42, 0.6, '#d9543f');
  house(root, 0.8, -0.4, -0.55, '#e9a13b');
  house(root, -0.3, -1.0, 0.15, '#5b8fc7');
  const church = house(root, 0.42, -1.0, -0.2, '#f4e6cf', 0.36, 0.38, 0.4);
  add(church, box(0.17, 0.62, 0.17), '#f4e6cf', 0, 0.36, 0.2);
  add(church, cone(0.15, 0.36, 4), '#fdfeff', 0, 0.84, 0.2).rotation.y = Math.PI / 4;
  add(church, box(0.06, 0.09, 0.01), glow('#ffcf66'), 0, 0.55, 0.29);
  snowman(root, -0.42, 0.5, 0.25, '#ffffff', true);
  pine(root, 1.05, 0.12, 0.42);
  pine(root, -1.12, 0.1, 0.46);

  // Trenzinho que dá voltas pela vila.
  const R = 1.3;
  const y = groundAt(R) + 0.02;
  for (const r of [R - 0.04, R + 0.04]) add(root, new THREE.TorusGeometry(r, 0.008, 5, 90), '#5d6b85', 0, y, 0).rotation.x = Math.PI / 2;
  const cars = ['#c3271f', '#17734a', '#e9a13b', '#3f6fb5'].map((color, i) => {
    const car = new THREE.Group();
    add(car, box(0.12, 0.1, 0.19), color, 0, 0.09, 0);
    for (const wx of [-0.055, 0.055]) for (const wz of [-0.055, 0.055]) add(car, tube(0.026, 0.026, 0.02, 10), '#2b2b35', wx, 0.03, wz).rotation.z = Math.PI / 2;
    if (i === 0) {
      add(car, box(0.12, 0.1, 0.08), color, 0, 0.18, -0.05);
      add(car, tube(0.022, 0.016, 0.09), '#2b2b35', 0, 0.18, 0.055);
      add(car, ball(0.02), glow('#fff2b0'), 0, 0.1, 0.1);
    } else add(car, box(0.09, 0.07, 0.13), ['#ffd95e', '#ffffff', '#ff8f86'][i - 1], 0, 0.165, 0);
    root.add(car);
    return car;
  });
  animate.push((t) => cars.forEach((car, i) => {
    const a = t * 0.45 - i * 0.175;
    car.position.set(Math.sin(a) * R, y, Math.cos(a) * R);
    car.rotation.y = a + Math.PI / 2;
  }));
}

function reindeer(color = '#8a5a35') {
  const g = new THREE.Group();
  add(g, box(0.06, 0.07, 0.15), color, 0, 0.12, 0);
  add(g, box(0.035, 0.1, 0.035), color, 0, 0.19, 0.07);
  add(g, box(0.045, 0.045, 0.08), color, 0, 0.24, 0.095);
  add(g, ball(0.013), glow('#ff4433'), 0, 0.24, 0.14);
  for (const x of [-0.02, 0.02]) {
    for (const z of [-0.055, 0.055]) add(g, box(0.014, 0.1, 0.014), color, x, 0.05, z);
    const antler = add(g, tube(0.005, 0.005, 0.1, 5), '#e8d3b0', x * 1.8, 0.3, 0.07);
    antler.rotation.z = -Math.sign(x) * 0.5;
  }
  return g;
}

function forest(root, animate) {
  bigTree(root, animate, 0.1, -0.35, 1.45);
  [[-0.75, -0.75, 0.95], [0.85, -0.8, 0.85], [-1.15, -0.2, 0.7], [1.2, -0.2, 0.62], [-0.3, -1.25, 0.85], [0.5, -1.2, 0.7], [-1.2, 0.45, 0.45], [1.2, 0.45, 0.4]]
    .forEach(([x, z, s], i) => pine(root, x, z, s, i % 2 ? '#1f6b4a' : '#2a7f63'));
  const cabin = house(root, -0.62, 0.22, 0.5, '#8a5a35', 0.46, 0.28, 0.36);
  add(cabin, box(0.52, 0.03, 0.12), '#6b4227', 0, 0.01, 0.24);
  const deer = reindeer();
  deer.scale.setScalar(1.35);
  deer.position.set(0.62, groundAt(0.8), 0.5);
  deer.rotation.y = -0.8;
  root.add(deer);
  add(root, ball(0.2), glow('#fff3cf'), -0.75, 1.05, -1.15);

  // Trenó do Papai Noel cruzando o céu.
  const sleigh = new THREE.Group();
  add(sleigh, box(0.13, 0.07, 0.22), '#d8261d', 0, 0.08, -0.12);
  add(sleigh, box(0.13, 0.12, 0.03), '#d8261d', 0, 0.14, -0.22);
  add(sleigh, ball(0.055), '#d8261d', 0, 0.17, -0.12);
  add(sleigh, ball(0.035), '#ffd9b8', 0, 0.245, -0.12);
  santaHat(sleigh, 0, 0.27, -0.12, 0.03);
  add(sleigh, ball(0.06), '#8a5a35', 0, 0.15, -0.185);
  for (const x of [-0.06, 0.06]) add(sleigh, box(0.012, 0.012, 0.3), '#ffd95e', x, 0.03, -0.1);
  for (const [x, z] of [[-0.04, 0.16], [0.04, 0.16], [0, 0.36]]) {
    const d = reindeer();
    d.scale.setScalar(0.62);
    d.position.set(x, 0.02, z);
    sleigh.add(d);
  }
  root.add(sleigh);
  animate.push((t) => {
    const a = t * 0.5;
    sleigh.position.set(Math.sin(a) * 1.05, 0.72 + Math.sin(a * 2) * 0.12, Math.cos(a) * 1.05);
    sleigh.rotation.set(-Math.cos(a * 2) * 0.2, a + Math.PI / 2, 0, 'YXZ');
  });
}

function palm(root, animate, x, z, height, lean) {
  const g = group(root, x, z);
  let px = 0;
  const steps = 9;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    px = lean * t * t;
    add(g, tube(0.045 - t * 0.012, 0.055 - t * 0.012, height / steps + 0.02), i % 2 ? '#9a6a3f' : '#86582f', px, t * height, 0).rotation.z = -lean * t * 0.9;
  }
  const crown = new THREE.Group();
  crown.position.set(px, height + 0.03, 0);
  g.add(crown);
  for (let i = 0; i < 8; i++) {
    const geometry = new THREE.BoxGeometry(0.62, 0.014, 0.17, 7, 1, 1).translate(0.31, 0, 0);
    const p = geometry.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const t = p.getX(k) / 0.62;
      p.setZ(k, p.getZ(k) * (0.35 + 1.6 * t * (1 - t) + 0.25 * (1 - t)));
      p.setY(k, p.getY(k) + 0.32 * t - 0.62 * t * t);
    }
    const leaf = add(new THREE.Group(), geometry, i % 2 ? '#2f9a5c' : '#23814b');
    leaf.rotation.y = (i / 8) * Math.PI * 2;
    crown.add(leaf);
  }
  for (const a of [0.4, 2.5, 4.6]) add(crown, ball(0.05), '#d8261d', Math.cos(a) * 0.075, -0.05, Math.sin(a) * 0.075);
  lights(g, 22, (t) => {
    const a = t * Math.PI * 10;
    return [lean * t * t + Math.cos(a) * 0.068, 0.06 + t * height * 0.93, Math.sin(a) * 0.068];
  }, animate);
  animate.push((t) => { crown.rotation.z = Math.sin(t * 1.1 + x) * 0.05; });
}

function beach(root, animate) {
  // O mar cobre a parte baixa do terreno; o que sobra é uma ilha.
  const SEA = -0.815;
  add(root, new THREE.CylinderGeometry(1.76, 1.76, 0.02, 72), mat('#1fa7b8', { roughness: 0.2, flatShading: false }), 0, SEA, 0);
  const foam = add(root, new THREE.RingGeometry(1.06, 1.13, 72), mat('#ffffff', { flatShading: false }), 0, SEA + 0.014, 0);
  foam.rotation.x = -Math.PI / 2;
  add(root, new THREE.SphereGeometry(0.34, 24, 16), glow('#fff0b8'), 0.45, -0.42, -1.5);
  palm(root, animate, -0.55, 0.05, 1.3, 0.38);
  palm(root, animate, -0.85, -0.12, 0.9, -0.22);

  const sandman = snowman(root, 0.22, 0.38, -0.1, '#e8bd72', true);
  add(sandman, box(0.13, 0.034, 0.02), '#1d1d26', 0, 0.492, 0.075);

  const shade = group(root, 0.78, 0.05);
  add(shade, tube(0.012, 0.012, 0.75), '#ffffff', 0, 0.36, 0);
  for (let i = 0; i < 8; i++) add(shade, new THREE.ConeGeometry(0.36, 0.17, 3, 1, false, (i / 8) * Math.PI * 2, Math.PI / 4), mat(i % 2 ? '#fff3dc' : '#d8261d', { side: THREE.DoubleSide }), 0, 0.76, 0);
  add(shade, box(0.2, 0.17, 0.17), '#17734a', 0.05, 0.1, 0.3);
  add(shade, box(0.21, 0.175, 0.035), '#ffd95e', 0.05, 0.1, 0.3);

  const board = group(root, -0.86, 0.45, 0.5, 0.3);
  const plank = add(board, new THREE.SphereGeometry(0.4, 16, 12), '#ff6f59');
  plank.scale.set(0.26, 1, 0.06);
  board.rotation.z = 0.12;

  const boat = new THREE.Group();
  add(boat, box(0.3, 0.05, 0.1), '#8a5a35', 0, 0.03, 0);
  add(boat, tube(0.007, 0.007, 0.42), '#ffffff', 0, 0.23, 0);
  const sail = new THREE.Shape([new THREE.Vector2(0.015, 0.08), new THREE.Vector2(0.2, 0.1), new THREE.Vector2(0.015, 0.43)]);
  add(boat, new THREE.ShapeGeometry(sail), mat('#ffffff', { side: THREE.DoubleSide }));
  root.add(boat);
  animate.push((t) => {
    boat.position.set(Math.sin(t * 0.22) * 0.7, SEA + 0.02 + Math.sin(t * 1.6) * 0.012, -1.28);
    boat.rotation.z = Math.sin(t * 1.3) * 0.07;
    foam.scale.setScalar(1.01 + Math.sin(t * 0.9) * 0.02);
  });
}
