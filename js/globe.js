import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GROUND_RADIUS, SCENES, groundAt } from './scenes.js';

const RADIUS = 2;
const FLAKES = 1500;
const BOX = 4.5;
const FRESNEL_VERTEX = 'varying vec3 vN; varying vec3 vV; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }';
const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

export class Globe {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);

    const key = new THREE.DirectionalLight('#fff1dc', 2.4);
    key.position.set(4, 7, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 18 });
    key.shadow.bias = -0.0015;
    this.scene.add(key);

    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.body = new THREE.Group();
    this.scene.add(this.body);
    this.time = 0;
    this.yaw = 0;
    this.yawSpeed = 0;
    this.idle = 10;
    this.offset = new THREE.Vector2();
    this.velocity = new THREE.Vector2();
    this.agitation = 0;
    this.keySpeed = 0;
    this.buildBase();
    this.buildGlass();
    this.buildSnow();
    this.buildFloor();
    this.last = performance.now();
    this.renderer.setAnimationLoop((now) => this.frame(now));
  }

  buildBase() {
    const wood = new THREE.MeshStandardMaterial({ color: '#5a2413', roughness: 0.38 });
    const brass = new THREE.MeshStandardMaterial({ color: '#e0a94a', metalness: 1, roughness: 0.28 });
    const profile = [[0, -2.1], [2.02, -2.1], [2.06, -2.04], [2.06, -1.92], [1.98, -1.86], [1.84, -1.82], [1.8, -1.74], [1.8, -1.2], [1.84, -1.12], [1.9, -1.06], [1.88, -0.98], [1.76, -0.94], [1.7, -0.98]];
    const base = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 96), wood);
    base.castShadow = base.receiveShadow = true;
    this.body.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.83, 0.035, 10, 96), brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.93;
    this.body.add(ring);

    this.plaque = document.createElement('canvas');
    this.plaque.width = 1024;
    this.plaque.height = 224;
    this.plaqueTexture = new THREE.CanvasTexture(this.plaque);
    this.plaqueTexture.colorSpace = THREE.SRGBColorSpace;
    this.plaqueTexture.anisotropy = 8;
    const arc = 1.12;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.82, 1.82, 0.44, 40, 1, true, -arc / 2, arc), new THREE.MeshStandardMaterial({ map: this.plaqueTexture, metalness: 0.35, roughness: 0.4 }));
    plate.position.y = -1.47;
    this.body.add(plate);

    this.key = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 12), brass);
    stem.rotation.z = Math.PI / 2;
    this.key.add(stem);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.045, 10, 24), brass);
      wing.position.set(0.24, s * 0.15, 0);
      this.key.add(wing);
    }
    this.key.position.set(1.98, -1.47, 0);
    this.body.add(this.key);
  }

  setPlaque(text) {
    const c = this.plaque.getContext('2d');
    const { width: w, height: h } = this.plaque;
    c.fillStyle = '#efc168';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#7a4a12';
    c.lineWidth = 5;
    c.strokeRect(16, 16, w - 32, h - 32);
    c.fillStyle = '#4b2408';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let size = 110;
    do { c.font = `${size}px "Bagel Fat One", sans-serif`; size -= 4; } while (c.measureText(text).width > w - 110 && size > 30);
    c.fillText(text, w / 2, h / 2 + 6);
    this.plaqueTexture.needsUpdate = true;
  }

  buildGlass() {
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(RADIUS * 0.985, 64, 48), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uStars: { value: 1 }, uTime: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vP; uniform vec3 uTop, uLow; uniform float uStars, uTime;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        void main(){
          vec3 d = normalize(vP);
          vec3 col = mix(uLow, uTop, smoothstep(-.35, .75, d.y));
          vec2 g = vec2(atan(d.x, d.z) * 9., d.y * 11.), c = floor(g);
          float h = hash(c);
          float s = step(.8, h) * smoothstep(.1, 0., length(fract(g) - .5 - (vec2(hash(c + 2.), hash(c + 5.)) - .5) * .6));
          col += s * uStars * smoothstep(-.05, .3, d.y) * (.6 + .4 * sin(uTime * 2. + h * 80.));
          gl_FragColor = vec4(col, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    this.body.add(this.sky);

    const rim = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 64, 48), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, vertexShader: FRESNEL_VERTEX,
      fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){
        float f = 1. - max(dot(normalize(vN), normalize(vV)), 0.);
        gl_FragColor = vec4(mix(vec3(.75, .88, 1.), vec3(1.), f), pow(f, 3.2) * .75);
      }`,
    }));
    const shine = new THREE.Mesh(rim.geometry, new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.09, roughness: 0.03, metalness: 0, envMapIntensity: 3, clearcoat: 1, depthWrite: false }));
    rim.renderOrder = 10;
    shine.renderOrder = 11;
    this.body.add(rim, shine);
    this.inside = new THREE.PointLight('#ffd9a0', 5, 4.5, 1.6);
    this.inside.position.set(0.2, 0.5, 1.0);
    this.body.add(this.inside);
  }

  buildFloor() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const fade = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    fade.addColorStop(0, 'rgba(70,5,2,.75)');
    fade.addColorStop(0.55, 'rgba(70,5,2,.42)');
    fade.addColorStop(1, 'rgba(70,5,2,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 256, 256);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = -2.12;
    this.scene.add(this.shadow);
  }

  buildSnow() {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d');
    const dot = g.createRadialGradient(16, 16, 4, 16, 16, 16);
    dot.addColorStop(0, '#fff');
    dot.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = dot;
    g.fillRect(0, 0, 32, 32);
    this.pos = new Float32Array(FLAKES * 3);
    this.vel = new Float32Array(FLAKES * 3);
    for (let i = 0; i < FLAKES; i++) this.dropFlake(i, Math.random() * 2.6 - 0.8);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.snow = new THREE.Points(geometry, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.055, transparent: true, depthWrite: false, toneMapped: false }));
    this.snow.frustumCulled = false;
    this.snow.renderOrder = 5;
    this.body.add(this.snow);
  }

  dropFlake(i, y) {
    const r = Math.sqrt(Math.random()) * Math.sqrt(Math.max(0, 3.4 - y * y)) * 0.96;
    const a = Math.random() * Math.PI * 2;
    this.pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    this.vel.set([0, -0.2, 0], i * 3);
  }

  setScene(id) {
    if (this.world) {
      this.body.remove(this.world);
      this.world.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    }
    const spec = SCENES[id];
    this.world = new THREE.Group();
    this.animate = [];
    const curve = Array.from({ length: 16 }, (_, i) => { const r = (i / 15) * GROUND_RADIUS; return new THREE.Vector2(r, groundAt(r)); });
    const ground = new THREE.Mesh(new THREE.LatheGeometry(curve, 72), new THREE.MeshStandardMaterial({ color: spec.ground, roughness: 0.95, side: THREE.DoubleSide }));
    ground.receiveShadow = true;
    this.world.add(ground);
    spec.build(this.world, this.animate);
    this.body.add(this.world);
    this.sky.material.uniforms.uTop.value.set(spec.sky[0]);
    this.sky.material.uniforms.uLow.value.set(spec.sky[1]);
    this.sky.material.uniforms.uStars.value = spec.stars;
  }

  /** Sacode de verdade: empurra o globo e levanta a neve do chão. */
  shake(power = 1) {
    if (this.wrapped) return;
    this.agitation = Math.min(1.6, this.agitation + power);
    const push = this.still.matches ? 0 : 7 * power;
    this.velocity.x += (Math.random() < 0.5 ? -1 : 1) * push;
    this.velocity.y += push * 0.45;
    for (let i = 0; i < FLAKES; i++) {
      this.vel[i * 3] += (Math.random() - 0.5) * 3 * power;
      this.vel[i * 3 + 1] += Math.random() * 3.4 * power;
      this.vel[i * 3 + 2] += (Math.random() - 0.5) * 3 * power;
    }
  }

  turn(dx) {
    this.yaw += dx;
    this.yawSpeed = dx * 45;
    this.idle = 0;
  }

  wrap() {
    this.unwrapBox();
    this.wrapped = true;
    this.body.visible = false;
    this.yaw = 0;
    const paper = new THREE.MeshStandardMaterial({ color: '#17734a', roughness: 0.55, side: THREE.DoubleSide, transparent: true });
    const ribbon = new THREE.MeshStandardMaterial({ color: '#fff0cf', roughness: 0.4, side: THREE.DoubleSide, transparent: true });
    this.gift = new THREE.Group();
    this.gift.position.y = -2.1;
    this.gift.rotation.y = 0.5;
    this.gift.materials = [paper, ribbon];
    const solid = (w, h, d, material, parent, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    const H = 3.7;
    this.walls = [0, 1, 2, 3].map((i) => {
      const side = new THREE.Group();
      side.rotation.y = (i * Math.PI) / 2;
      const hinge = new THREE.Group();
      hinge.position.z = BOX / 2;
      side.add(hinge);
      solid(BOX, H, 0.05, paper, hinge, 0, H / 2, 0);
      solid(0.55, H, 0.07, ribbon, hinge, 0, H / 2, 0.01);
      this.gift.add(side);
      return hinge;
    });
    this.lid = new THREE.Group();
    this.lid.position.y = H;
    solid(BOX + 0.25, 0.5, BOX + 0.25, paper, this.lid, 0, 0.1, 0);
    solid(0.56, 0.52, BOX + 0.28, ribbon, this.lid, 0, 0.1, 0);
    solid(BOX + 0.28, 0.52, 0.56, ribbon, this.lid, 0, 0.1, 0);
    for (const s of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.15, 12, 32), ribbon);
      loop.scale.set(1.25, 0.8, 1);
      loop.position.set(s * 0.52, 0.66, 0);
      loop.rotation.z = s * 0.35;
      loop.castShadow = true;
      this.lid.add(loop);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), ribbon);
    knot.position.y = 0.52;
    this.lid.add(knot);
    this.gift.add(this.lid);
    this.gift.scale.setScalar(0.77);
    this.scene.add(this.gift);
  }

  unwrapBox() {
    if (!this.gift) return;
    this.scene.remove(this.gift);
    this.gift.traverse((o) => o.geometry?.dispose());
    this.gift.materials.forEach((m) => m.dispose());
    this.gift = null;
    this.opening = null;
    this.wrapped = false;
    this.body.visible = true;
    this.body.scale.setScalar(1);
  }

  open() {
    return new Promise((resolve) => { this.opening = { t: 0, resolve }; this.body.visible = true; });
  }

  stepGift(dt) {
    if (!this.opening) {
      if (!this.still.matches) {
        const beat = this.time % 2.6;
        this.gift.rotation.z = beat < 0.5 ? Math.sin(beat * 38) * 0.025 * (1 - beat * 2) : 0;
      }
      return;
    }
    const o = this.opening;
    o.t += dt / (this.still.matches ? 0.4 : 1.7);
    this.gift.rotation.z = 0;
    const lid = ease(o.t / 0.6);
    this.lid.position.y = 3.7 + lid * 4;
    this.lid.rotation.set(lid * 0.5, lid * 1.2, lid * 0.7);
    const fall = ease((o.t - 0.2) / 0.55);
    this.walls.forEach((w) => { w.rotation.x = fall * 1.5; });
    const gone = ease((o.t - 0.55) / 0.45);
    this.gift.materials.forEach((m) => { m.opacity = 1 - gone; });
    this.body.scale.setScalar(0.72 + 0.28 * ease((o.t - 0.3) / 0.6));
    if (o.t >= 1) {
      this.unwrapBox();
      this.shake(1);
      o.resolve();
    }
  }

  stepSnow(dt) {
    const { pos, vel } = this;
    this.agitation *= 0.5 ** (dt / 1.3);
    const a = this.agitation;
    const t = this.time;
    const drag = Math.exp(-dt * 1.7);
    for (let i = 0; i < FLAKES; i++) {
      const k = i * 3;
      let [x, y, z] = [pos[k], pos[k + 1], pos[k + 2]];
      const floor = groundAt(Math.hypot(x, z)) + 0.015;
      const resting = y <= floor && vel[k + 1] <= 0.05;
      if (resting && a < 0.12) {
        // Um floco de cada vez volta ao alto, para nunca parar de nevar.
        if (Math.random() < dt * 0.045) this.dropFlake(i, 1.2 + Math.random() * 0.55);
        continue;
      }
      const wind = 0.12 + a * 3.2;
      vel[k] = vel[k] * drag + (Math.sin(y * 2.3 + t * 1.3 + i) * wind - z * a * 1.6) * dt;
      vel[k + 1] = vel[k + 1] * drag + (-0.5 - (i % 7) * 0.035 + Math.cos(x * 2.1 + t + i * 0.7) * a * 2.6) * dt;
      vel[k + 2] = vel[k + 2] * drag + (Math.cos(y * 2.1 + t * 1.1 + i * 1.3) * wind + x * a * 1.6) * dt;
      x += vel[k] * dt;
      y += vel[k + 1] * dt;
      z += vel[k + 2] * dt;
      const r = Math.hypot(x, y, z);
      if (r > 1.92) {
        const s = 1.92 / r;
        x *= s; y *= s; z *= s;
        const out = (vel[k] * x + vel[k + 1] * y + vel[k + 2] * z) / 1.92;
        if (out > 0) for (let j = 0; j < 3; j++) vel[k + j] -= (1.3 * out * [x, y, z][j]) / 1.92;
      }
      const low = groundAt(Math.min(GROUND_RADIUS, Math.hypot(x, z))) + 0.014;
      if (y < low) { y = low; vel[k] = vel[k + 1] = vel[k + 2] = 0; }
      pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
    }
    this.snow.geometry.attributes.position.needsUpdate = true;
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return false;
    if (w === this.w && h === this.h) return true;
    this.w = w;
    this.h = h;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    // Cabe 5,7 de altura (com espaço para os botões) e 5,1 de largura.
    const distance = Math.max(5.7 / 2 / half, 5.1 / 2 / (half * this.camera.aspect)) + 1.6;
    this.camera.position.set(0, 1.5, distance);
    this.camera.lookAt(0, -0.42, 0);
    this.camera.updateProjectionMatrix();
    return true;
  }

  frame(now) {
    const dt = Math.min(0.04, (now - this.last) / 1000);
    this.last = now;
    if (!this.resize()) return;
    this.time += dt;
    if (this.gift) this.stepGift(dt);
    if (this.body.visible) {
      this.stepSnow(dt);
      // Com movimento reduzido, o cenário fica parado em uma pose.
      this.animate?.forEach((f) => f(this.still.matches ? 2 : this.time));
      this.sky.material.uniforms.uTime.value = this.time;
      this.idle += dt;
      if (this.idle > 0.05) {
        this.yaw += this.yawSpeed * dt;
        this.yawSpeed *= Math.exp(-dt * 2.5);
      }
      if (this.idle > 4) {
        const sway = this.still.matches ? 0 : Math.sin(this.time * 0.35) * 0.28;
        const near = Math.round(this.yaw / (Math.PI * 2)) * Math.PI * 2;
        this.yaw += (near + sway - this.yaw) * (1 - Math.exp(-dt * 1.2));
      }
      this.velocity.addScaledVector(this.offset, -190 * dt).multiplyScalar(Math.exp(-dt * 6));
      this.offset.addScaledVector(this.velocity, dt);
      this.body.position.set(this.offset.x, Math.max(0, this.offset.y), 0);
      this.body.rotation.set(0, this.yaw, -this.offset.x * 0.35);
      this.shadow.position.x = this.offset.x;
      this.key.rotation.x += this.keySpeed * dt * 2.2;
    }
    this.renderer.render(this.scene, this.camera);
  }

  /** Foto quadrada, com o fundo vermelho da página. */
  photo() {
    this.renderer.render(this.scene, this.camera);
    const src = this.renderer.domElement;
    const side = Math.min(src.width, src.height);
    const out = document.createElement('canvas');
    out.width = out.height = 1200;
    const c = out.getContext('2d');
    const bg = c.createRadialGradient(600, 560, 40, 600, 600, 760);
    bg.addColorStop(0, '#e04a35');
    bg.addColorStop(1, '#c3271f');
    c.fillStyle = bg;
    c.fillRect(0, 0, 1200, 1200);
    c.drawImage(src, (src.width - side) / 2, (src.height - side) / 2, side, side, 0, 0, 1200, 1200);
    return new Promise((resolve) => out.toBlob(resolve, 'image/png'));
  }
}
