// Grand Luxury Tree by Pan Wang (MIT), adapted for staged growth and shared rendering.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
const CONFIG = {
  particles: { treeHeight: 18, treeRadius: 6.5, count: 1190, dustCount: 1060 },
  colors: { champagneGold: 0xffd487, deepGreen: 0x073c30, accentRed: 0x99162e },
};
export const mainGroup = new THREE.Group();
export function damp(k, dt) {
  return 1 - Math.exp(-k * dt);
}

/** 生成拐杖糖的红白斜条纹贴图。 */
export function createCaneTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = "#880000";
  ctx.beginPath();
  for (let i = -128; i < 256; i += 32) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 128);
    ctx.lineTo(i + 16, 128);
    ctx.lineTo(i - 16, 0);
  }
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}

export const particleSystem = [];

/** 所有 InstancedMesh，每帧统一置一次 needsUpdate。 */
export const instancedMeshes = [];

export function registerInstancedMesh(mesh) {
  instancedMeshes.push(mesh);
  return mesh;
}

export class Particle {
  constructor(mesh, type, isDust = false, instanced = null) {
    this.mesh = mesh;
    this.type = type;
    this.isDust = isDust;
    this.instanced = instanced;

    this.posTree = new THREE.Vector3();
    this.posScatter = new THREE.Vector3();
    this.baseScale = mesh.scale.x;

    const speedMult = 2.0;
    this.spinSpeed = new THREE.Vector3(
      (Math.random() - 0.5) * speedMult,
      (Math.random() - 0.5) * speedMult,
      (Math.random() - 0.5) * speedMult,
    );

    this.calculatePositions();
  }

  calculatePositions() {
    this.randomizeScatterPosition(this.isDust ? 12 : 9, this.isDust ? 19 : 12);

    const h = CONFIG.particles.treeHeight;
    const t = 0.024 + 0.948 * Math.pow(Math.random(), 1.12);
    const y = t * h - h / 2;

    const rMax = Math.max(CONFIG.particles.treeRadius * (1.0 - t), 0.5);
    const angle = t * 50 * Math.PI + Math.random() * Math.PI;
    const r = rMax * (0.8 + Math.random() * 0.4);

    this.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
  }

  /** 在一个球壳里均匀取点，作为散开时的位置。 */
  randomizeScatterPosition(minR, spread) {
    const r = minR + Math.random() * spread;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    this.posScatter.set(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.sin(phi) * Math.sin(theta),
      r * Math.cos(phi),
    );
  }

  update(dt, burst, growth, time, emphasis) {
    const stage = (this.posTree.y + 9) / 18;
    const reveal = THREE.MathUtils.smoothstep(growth - stage, -0.02, 0.1);
    const size = this.isDust
      ? burst * (0.8 + 0.4 * Math.sin(time * 4 + this.mesh.id))
      : reveal * (1 - burst * 0.68);
    this.mesh.position.copy(this.posTree).lerp(this.posScatter, burst);
    if (growth < 1.15 && !this.isDust) {
      this.mesh.position.y -= (1 - reveal) * 2;
      const taper =
        0.12 + 0.88 * THREE.MathUtils.smoothstep(growth - stage, 0, 0.31);
      this.mesh.position.x *= taper;
      this.mesh.position.z *= taper;
    }
    this.mesh.rotation.x += dt * this.spinSpeed.x * burst;
    this.mesh.rotation.y += dt * (0.24 + this.spinSpeed.y * burst);
    this.mesh.scale.setScalar(this.baseScale * size * emphasis);
    this.mesh.updateMatrix();
    this.instanced.mesh.setMatrixAt(this.instanced.index, this.mesh.matrix);
  }
}
export function createTree() {
  const caneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.5, 0),
    new THREE.Vector3(0, 0.3, 0),
    new THREE.Vector3(0.1, 0.5, 0),
    new THREE.Vector3(0.3, 0.4, 0),
  ]);

  const geo = {
    sphere: new THREE.SphereGeometry(0.5, 12, 10),
    box: new THREE.BoxGeometry(0.55, 0.55, 0.55),
    cane: new THREE.TubeGeometry(caneCurve, 16, 0.08, 8, false),
  };

  const mat = {
    gold: new THREE.MeshStandardMaterial({
      color: CONFIG.colors.champagneGold,
      metalness: 1.0,
      roughness: 0.1,
      envMapIntensity: 2.0,
      emissive: 0x443300,
      emissiveIntensity: 0.3,
    }),
    green: new THREE.MeshStandardMaterial({
      color: CONFIG.colors.deepGreen,
      metalness: 0.2,
      roughness: 0.8,
      emissive: 0x002200,
      emissiveIntensity: 0.2,
    }),
    red: new THREE.MeshPhysicalMaterial({
      color: CONFIG.colors.accentRed,
      metalness: 0.3,
      roughness: 0.2,
      clearcoat: 1.0,
      emissive: 0x330000,
    }),
    cane: new THREE.MeshStandardMaterial({
      map: createCaneTexture(),
      roughness: 0.4,
    }),
  };

  // 每种装饰物的出现权重，加起来是 1
  const kinds = [
    { type: "BOX", geo: geo.box, mat: mat.green, weight: 0.51 },
    { type: "GOLD_BOX", geo: geo.box, mat: mat.gold, weight: 0.15 },
    { type: "GOLD_SPHERE", geo: geo.sphere, mat: mat.gold, weight: 0.27 },
    { type: "RED", geo: geo.sphere, mat: mat.red, weight: 0.05 },
    { type: "CANE", geo: geo.cane, mat: mat.cane, weight: 0.02 },
  ];

  // InstancedMesh 的容量必须提前确定，所以先掷骰子决定每种各有几个
  const assignments = rollKinds(kinds, CONFIG.particles.count);

  kinds.forEach((kind, k) => {
    const total = assignments[k];
    if (!total) return;

    const instanced = makeInstancedMesh(kind.geo, kind.mat, total);

    for (let i = 0; i < total; i++) {
      const holder = new THREE.Object3D();
      holder.scale.setScalar(0.13 + Math.random() ** 1.75 * 0.37);
      holder.rotation.set(
        Math.random() * 6,
        Math.random() * 6,
        Math.random() * 6,
      );
      particleSystem.push(
        new Particle(holder, kind.type, false, { mesh: instanced, index: i }),
      );
    }
  });
}

/** 按权重把 total 个名额分配给各种装饰物。 */
function rollKinds(kinds, total) {
  const counts = new Array(kinds.length).fill(0);

  for (let i = 0; i < total; i++) {
    let r = Math.random();
    let k = 0;
    while (k < kinds.length - 1 && (r -= kinds[k].weight) >= 0) k++;
    counts[k]++;
  }

  return counts;
}

function makeInstancedMesh(geometry, material, count) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // 粒子散开后会远超初始包围球，交给 GPU 画就好，不值得每帧重算
  mesh.frustumCulled = false;
  mainGroup.add(mesh);
  return registerInstancedMesh(mesh);
}

export function createDust() {
  const count = CONFIG.particles.dustCount;
  if (!count) return;

  const geometry = new THREE.TetrahedronGeometry(0.08, 0);
  const material = new THREE.MeshBasicMaterial({
    color: 0xffeebb,
    transparent: true,
    opacity: 0.8,
  });
  const instanced = makeInstancedMesh(geometry, material, count);

  for (let i = 0; i < count; i++) {
    const holder = new THREE.Object3D();
    holder.scale.setScalar(0.5 + Math.random());
    particleSystem.push(
      new Particle(holder, "DUST", true, { mesh: instanced, index: i }),
    );
  }
}

function setupEnvironment(scene, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
}

function setupLights(scene) {
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));

  const innerLight = new THREE.PointLight(0xffaa00, 2, 20);
  innerLight.position.set(0, 5, 0);
  mainGroup.add(innerLight);

  const spotGold = new THREE.SpotLight(0xffcc66, 1200);
  spotGold.position.set(30, 40, 40);
  spotGold.angle = 0.5;
  spotGold.penumbra = 0.5;
  scene.add(spotGold);

  // 蓝色背光，营造月光感
  const spotBlue = new THREE.SpotLight(0x6688ff, 800);
  spotBlue.position.set(-30, 20, -30);
  scene.add(spotBlue);

  const fill = new THREE.DirectionalLight(0xffeebb, 0.8);
  fill.position.set(0, 0, 50);
  scene.add(fill);
}

export function createOrnaments(scene, renderer, mobile, accent) {
  if (mobile) {
    CONFIG.particles.count = 720;
    CONFIG.particles.dustCount = 460;
  }
  CONFIG.colors.champagneGold = new THREE.Color(accent).getHex();
  setupEnvironment(scene, renderer);
  setupLights(scene);
  scene.add(mainGroup);
  createTree();
  createDust();
}
export function updateOrnaments(dt, burst, growth, time, emphasis) {
  for (const p of particleSystem) p.update(dt, burst, growth, time, emphasis);
  for (const m of instancedMeshes) m.instanceMatrix.needsUpdate = true;
}
