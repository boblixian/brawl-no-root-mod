import * as THREE from "three";
import "./style.css";

const SAVE_KEY = "gtm-block-city-save-v1";
const SIZE = 240;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#9cc5d1");
scene.fog = new THREE.Fog("#9cc5d1", 90, 245);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 420);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.querySelector("#game").append(renderer.domElement);

scene.add(new THREE.HemisphereLight("#e3f7ff", "#63664c", 2.3));
const sunlight = new THREE.DirectionalLight("#fff1d2", 3.2);
sunlight.position.set(-65, 110, 65);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(2048, 2048);
sunlight.shadow.camera.left = -110;
sunlight.shadow.camera.right = 110;
sunlight.shadow.camera.top = 110;
sunlight.shadow.camera.bottom = -110;
sunlight.shadow.bias = -0.0002;
scene.add(sunlight);

const mats = {
  grass: new THREE.MeshStandardMaterial({ color: "#73976a", roughness: 1 }),
  road: new THREE.MeshStandardMaterial({ color: "#343d41", roughness: 0.92 }),
  line: new THREE.MeshStandardMaterial({ color: "#e1c67c", roughness: 0.9 }),
  sidewalk: new THREE.MeshStandardMaterial({ color: "#afa994", roughness: 1 }),
  park: new THREE.MeshStandardMaterial({ color: "#5e9561", roughness: 1 }),
  water: new THREE.MeshStandardMaterial({ color: "#428e9b", roughness: 0.32, metalness: 0.12 }),
  wood: new THREE.MeshStandardMaterial({ color: "#a66e42", roughness: 0.92 }),
  stone: new THREE.MeshStandardMaterial({ color: "#9aa3a3", roughness: 0.95 }),
  brick: new THREE.MeshStandardMaterial({ color: "#b55f45", roughness: 0.9 }),
  sand: new THREE.MeshStandardMaterial({ color: "#d0b77a", roughness: 1 }),
  leaf: new THREE.MeshStandardMaterial({ color: "#39764f", roughness: 1 }),
  glass: new THREE.MeshStandardMaterial({ color: "#6d9ba4", roughness: 0.28, metalness: 0.18 }),
  skin: new THREE.MeshStandardMaterial({ color: "#d8a47f", roughness: 0.9 }),
  dark: new THREE.MeshStandardMaterial({ color: "#202c34", roughness: 0.8 })
};
const blockMaterials = [mats.wood, mats.stone, mats.brick, mats.sand];
const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), mats.grass);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.08;
ground.receiveShadow = true;
scene.add(ground);

let lastFrame = performance.now();
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2(0, 0);
const keys = new Set();
const interactables = [];
const npcs = [];
const vehicles = [];
const treeInstances = [];
const roadMarkInstances = [];
const blockGroup = new THREE.Group();
scene.add(blockGroup);
let running = false, paused = false, inVehicle = false, vehicle = null, inventoryOpen = false;
let cameraYaw = Math.PI * 0.22, cameraPitch = 0.15, jumpSpeed = 0, onGround = true;
let totalTime = 0, dayClock = 8, toastTimer = 0, autosaveTimer = 0, radioOn = false;
let weatherCycle = 0, qualityHigh = true, questIndex = 0, wantedLevel = 0;
const isTouchDevice = matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
const player = { position: new THREE.Vector3(-5, 0, 0), speed: 0, health: 100, money: 2500 };
const inventory = { Wood: 8, Stone: 5, Brick: 4, Sand: 4, "City Token": 0 };
const questMarkers = [];
const playerRoot = new THREE.Group();
const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.48), new THREE.MeshStandardMaterial({ color: "#d8614c", roughness: 0.85 }));
body.position.y = 1.25;
body.castShadow = true;
playerRoot.add(body);
const head = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.62), mats.skin);
head.position.y = 2.15;
head.castShadow = true;
playerRoot.add(head);
const legs = [];
for (const x of [-0.24, 0.24]) {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.75, 0.34), mats.dark);
  leg.position.set(x, 0.38, 0);
  leg.castShadow = true;
  playerRoot.add(leg);
  legs.push(leg);
}
scene.add(playerRoot);

function box(parent, x, y, z, w, h, d, material, options = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = options.castShadow ?? true;
  mesh.receiveShadow = options.receiveShadow ?? true;
  if (options.name) mesh.name = options.name;
  parent.add(mesh);
  return mesh;
}

function addTree(x, z, scale = 1) {
  treeInstances.push({ x, z, scale });
}

function buildingMaterial(color, style = 0) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 128, 128);
  const windowColor = style % 2 ? "#b9d9cc" : "#f2cb75";
  for (let y = 8; y < 120; y += 22) {
    for (let x = 7; x < 120; x += 20) {
      ctx.fillStyle = "rgba(27,42,49,.33)";
      ctx.fillRect(x - 2, y - 2, 14, 16);
      ctx.fillStyle = windowColor;
      ctx.globalAlpha = 0.52 + ((x + y + style) % 4) * 0.1;
      ctx.fillRect(x, y, 10, 12);
      ctx.globalAlpha = 1;
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  return new THREE.MeshStandardMaterial({ map: texture, color: "#ffffff", roughness: 0.78 });
}
const facades = [
  buildingMaterial("#d6c6a9", 0), buildingMaterial("#b9c9c7", 1),
  buildingMaterial("#b97861", 2), buildingMaterial("#d4a961", 3),
  buildingMaterial("#7a9b9d", 4), buildingMaterial("#a6a2bd", 5)
];

function addDestructibleChunk(x, y, z, w, h, d, material, label = "BLOCK") {
  const chunk = box(scene, x, y, z, w, h, d, material, { name: label, castShadow: false, receiveShadow: false });
  chunk.userData.breakable = true;
  chunk.userData.resource = ["Wood", "Stone", "Brick", "Sand"][Math.floor(Math.random() * 4)];
  interactables.push(chunk);
  return chunk;
}

function addBuilding(x, z, floors, footprint = 7, colorIndex = 0, district = "DOWNTOWN") {
  const height = 3.4;
  const steps = Math.max(1, Math.ceil(floors / 2));
  const material = district === "DESERT EDGE" ? facades[3] : facades[colorIndex % facades.length];
  for (let i = 0; i < steps; i++) {
    const levelHeight = Math.min(2, floors - i * 2);
    addDestructibleChunk(x, levelHeight * height / 2 + i * height * 2, z, footprint, levelHeight * height, footprint, material, "BUILDING BLOCK");
  }
  const roof = box(scene, x, floors * height + 0.14, z, footprint + 0.2, 0.28, footprint + 0.2, mats.dark);
  roof.userData.breakable = true;
  roof.userData.resource = "Stone";
  interactables.push(roof);
  if (floors >= 5) {
    const antenna = box(scene, x + footprint * 0.24, floors * height + 1.3, z, 0.16, 2.3, 0.16, mats.stone);
    antenna.userData.breakable = true;
    antenna.userData.resource = "Stone";
    interactables.push(antenna);
  }
}

function addRoad(x, z, w, d, horizontal = true) {
  box(scene, x, 0.015, z, w, 0.07, d, mats.road, { castShadow: false });
  const length = horizontal ? w : d;
  const stripes = Math.floor(length / 7);
  for (let i = 0; i < stripes; i++) {
    const offset = -length / 2 + i * 7 + 3.5;
    roadMarkInstances.push({
      x: x + (horizontal ? offset : 0), z: z + (horizontal ? 0 : offset), horizontal
    });
  }
}

function flushStaticInstances() {
  const dummy = new THREE.Object3D();
  const trunks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.65, 2.4, 0.65), mats.wood, treeInstances.length);
  const crowns = new THREE.InstancedMesh(new THREE.BoxGeometry(2.7, 2.5, 2.7), mats.leaf, treeInstances.length);
  treeInstances.forEach(({ x, z, scale }, index) => {
    dummy.position.set(x, 1.2 * scale, z); dummy.scale.setScalar(scale); dummy.updateMatrix(); trunks.setMatrixAt(index, dummy.matrix);
    dummy.position.set(x, 3.2 * scale, z); dummy.updateMatrix(); crowns.setMatrixAt(index, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true; crowns.instanceMatrix.needsUpdate = true;
  trunks.castShadow = false; crowns.castShadow = false; scene.add(trunks, crowns);
  const marks = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.018, 0.14), mats.line, roadMarkInstances.length);
  roadMarkInstances.forEach(({ x, z, horizontal }, index) => {
    dummy.position.set(x, 0.061, z); dummy.rotation.set(0, horizontal ? 0 : Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1); dummy.updateMatrix(); marks.setMatrixAt(index, dummy.matrix);
  });
  marks.instanceMatrix.needsUpdate = true; marks.castShadow = false; marks.receiveShadow = false; scene.add(marks);
  treeInstances.length = 0; roadMarkInstances.length = 0;
}

function addDistrictSign(text, x, z, color = "#f3d37a") {
  const label = document.createElement("canvas");
  label.width = 512; label.height = 96;
  const ctx = label.getContext("2d");
  ctx.fillStyle = "rgba(17,26,30,.82)"; ctx.fillRect(0, 0, 512, 96);
  ctx.font = "700 36px Arial"; ctx.fillStyle = color; ctx.fillText(text, 24, 61);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(label), transparent: true }));
  sprite.scale.set(15, 2.8, 1); sprite.position.set(x, 6, z); scene.add(sprite);
}

function makeCar(x, z, color, name, scale = 1, police = false) {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.18 });
  box(car, 0, 0.72, 0, 2 * scale, 0.75 * scale, 4.1 * scale, paint);
  box(car, 0, 1.34 * scale, -0.28 * scale, 1.63 * scale, 0.68 * scale, 2.05 * scale, mats.glass);
  for (const wx of [-0.88, 0.88]) for (const wz of [-1.25, 1.25]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38 * scale, 0.38 * scale, 0.24 * scale, 8), mats.dark);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(wx * scale, 0.38 * scale, wz * scale);
    wheel.castShadow = true; car.add(wheel);
  }
  if (police) {
    box(car, -0.3, 1.83, -0.3, 0.35, 0.16, 0.28, new THREE.MeshStandardMaterial({ color: "#e33e4e", emissive: "#80202b", emissiveIntensity: 1 }));
    box(car, 0.3, 1.83, -0.3, 0.35, 0.16, 0.28, new THREE.MeshStandardMaterial({ color: "#3974f2", emissive: "#182f87", emissiveIntensity: 1 }));
  }
  car.position.set(x, 0, z);
  car.userData = { name, speed: 0, max: name.includes("RAPTOR") ? 31 : name.includes("VAN") ? 19 : 25, police, occupied: false };
  scene.add(car); vehicles.push(car);
  return car;
}

function makeNPC(x, z, color, phase = Math.random() * 10) {
  const npc = new THREE.Group();
  box(npc, 0, 1.1, 0, 0.65, 1.05, 0.48, new THREE.MeshStandardMaterial({ color }));
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 0.48), mats.skin);
  h.position.y = 1.93; h.castShadow = true; npc.add(h);
  npc.position.set(x, 0, z);
  npc.userData = { origin: new THREE.Vector3(x, 0, z), phase, speed: 0.7 + Math.random() * 0.5 };
  scene.add(npc); npcs.push(npc);
}

function makeWorld() {
  const cell = 24;
  for (let i = -4; i <= 4; i++) {
    addRoad(0, i * cell, SIZE, 8, true);
    addRoad(i * cell, 0, 8, SIZE, false);
  }
  for (let gx = -4; gx < 4; gx++) for (let gz = -4; gz < 4; gz++) {
    const cx = gx * cell + 12, cz = gz * cell + 12;
    const park = Math.abs(cx - 12) < 14 && Math.abs(cz - 12) < 14;
    const industrial = cx > 48 && cz > 40;
    const suburb = cx < -35 && cz < -28;
    const floors = suburb ? 1 + Math.floor(Math.random() * 2) : industrial ? 1 + Math.floor(Math.random() * 3) : 2 + Math.floor(Math.random() * 6);
    if (!park && Math.random() > (suburb ? 0.22 : 0.09)) {
      addBuilding(cx + (Math.random() - 0.5) * 5, cz + (Math.random() - 0.5) * 5, floors, suburb ? 6 : 8, Math.floor(Math.random() * 6), industrial ? "INDUSTRIAL" : "DOWNTOWN");
    }
    if (park) {
      box(scene, cx, 0.045, cz, 17, 0.06, 17, mats.park, { castShadow: false });
      for (let t = 0; t < 11; t++) addTree(cx + (Math.random() - 0.5) * 15, cz + (Math.random() - 0.5) * 15, 0.75 + Math.random() * 0.55);
      box(scene, cx + 3, 0.08, cz - 2, 5, 0.15, 4, mats.water, { castShadow: false });
    } else if (Math.random() > 0.55) {
      addTree(cx + (Math.random() - 0.5) * 15, cz + (Math.random() - 0.5) * 15, 0.75);
    }
  }
  // The town thins into a sandy edge, pine woods and a stepped mountain ridge.
  box(scene, 101, 0.025, -8, 38, 0.08, 190, mats.sand, { castShadow: false });
  for (let i = 0; i < 24; i++) {
    const x = 84 + Math.random() * 28, z = -88 + Math.random() * 176;
    const rock = box(scene, x, 2 + Math.random() * 8, z, 8 + Math.random() * 9, 5 + Math.random() * 15, 8 + Math.random() * 9, mats.stone);
    rock.userData.breakable = true; rock.userData.resource = "Stone"; interactables.push(rock);
  }
  for (let x = -102; x < -55; x += 7) for (let z = -80; z < 90; z += 8) if (Math.random() > 0.22) addTree(x + Math.random() * 4, z + Math.random() * 4, 1 + Math.random() * 0.7);
  addRoad(-3, -102, 158, 9, true);
  box(scene, 55, 0.035, -94, 31, 0.08, 17, mats.road, { castShadow: false });
  addDistrictSign("DOWNTOWN", 8, -8);
  addDistrictSign("SOUTH PARK", 18, 30, "#9fe4a6");
  addDistrictSign("PINE RIDGE", -72, -10, "#9fe4a6");
  addDistrictSign("SANDSTONE YARD", 97, 2, "#f3d37a");
  const colors = ["#d55048", "#4b9bca", "#d7a747", "#6a9a64", "#7366af", "#e7e1d3", "#bf7050", "#3f5967", "#d36e9a", "#dedbce"];
  for (let i = 0; i < 20; i++) {
    const x = (Math.random() - 0.5) * 115, z = (Math.random() - 0.5) * 115;
    if (Math.abs(x % 24) > 5 && Math.abs(z % 24) > 5) makeCar(x, z, colors[i % colors.length], ["CITY RUNNER", "NIGHTJAR", "DUST DEVIL", "BOX VAN", "RAPTOR S", "ROAD KING", "MESA SUV", "CITY BIKE"][i % 8], i % 8 === 4 ? 1.15 : 1);
  }
  makeCar(-13, 1, "#e7b648", "CITY RUNNER");
  makeCar(11, -7, "#f0eee3", "PATROL", 1, true);
  for (let i = 0; i < 34; i++) {
    const x = (Math.random() - 0.5) * 145, z = (Math.random() - 0.5) * 145;
    makeNPC(x, z, ["#4f8e93", "#d47c52", "#667aaf", "#b0a65e", "#a76b91"][i % 5]);
  }
  for (const [x, z] of [[-5, 0], [15, 20], [-67, -10], [92, -6], [60, 33], [-32, 52]]) {
    const pickup = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshStandardMaterial({ color: "#f0ca6a", emissive: "#7a5015", emissiveIntensity: 0.8 }));
    pickup.position.set(x, 0.9, z); pickup.userData.pickup = true; pickup.userData.resource = "City Token";
    pickup.castShadow = true; scene.add(pickup); interactables.push(pickup); questMarkers.push(pickup);
  }
  const marker = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.14, 6, 28), new THREE.MeshStandardMaterial({ color: "#6ee9e0", emissive: "#2ebeb4", emissiveIntensity: 1.2 }));
  marker.rotation.x = Math.PI / 2; marker.position.set(15, 0.45, 20); marker.userData.mission = true; scene.add(marker);
  scene.add(new THREE.GridHelper(SIZE, 120, "#58765e", "#58765e")).position.y = -0.09;
  flushStaticInstances();
}

makeWorld();
const hotbarItems = ["Wood", "Stone", "Brick", "Sand"];
let selectedSlot = 0;
const marker = scene.children.find(obj => obj.userData?.mission);
const questSteps = [
  { title: "A FRIEND IN NEED", copy: "Find the blue marker in the park.", target: new THREE.Vector3(15, 0, 20), reward: 400 },
  { title: "PICKUP RUN", copy: "Collect the golden token in the pine woods.", target: new THREE.Vector3(-67, 0, -10), reward: 650 },
  { title: "SANDSTONE DELIVERY", copy: "Reach the marker at the edge of town.", target: new THREE.Vector3(92, 0, -6), reward: 850 },
  { title: "BLOCK CITY REGULAR", copy: "Job complete. Explore, build and collect tokens.", target: null, reward: 0 }
];

function setToast(text) {
  const el = document.querySelector("#toast");
  el.textContent = text; el.classList.add("show"); toastTimer = 2.7;
}
function updateHUD() {
  document.querySelector("#money").textContent = `$ ${Math.floor(player.money).toLocaleString()}`;
  document.querySelector(".health-track i").style.width = `${player.health}%`;
  document.querySelector("#wanted").textContent = "★".repeat(wantedLevel) + "☆".repeat(5 - wantedLevel);
  document.querySelector("#wanted").classList.toggle("active", wantedLevel > 0);
  document.querySelector("#vehicle-card").classList.toggle("hidden", !inVehicle);
  if (inVehicle) {
    document.querySelector("#vehicle-name").textContent = vehicle.userData.name;
    document.querySelector("#speed").textContent = Math.floor(Math.abs(vehicle.userData.speed) * 3.2);
  }
  const step = questSteps[questIndex];
  document.querySelector("#mission-title").textContent = step.title;
  document.querySelector("#mission-copy").textContent = step.copy;
  document.querySelector("#district").textContent = districtAt(player.position.x, player.position.z);
  document.querySelector("#hotbar").innerHTML = hotbarItems.map((item, index) =>
    `<button class="${selectedSlot === index ? "selected" : ""}" data-slot="${index}"><span>${index + 1}</span><i style="--block:${["#a66e42", "#9aa3a3", "#b55f45", "#d0b77a"][index]}"></i><b>${inventory[item] ?? 0}</b></button>`
  ).join("");
}
function districtAt(x, z) {
  if (Math.abs(x - 12) < 18 && Math.abs(z - 12) < 18) return "SOUTH PARK";
  if (x < -55) return "PINE RIDGE";
  if (x > 80) return "SANDSTONE YARD";
  if (x > 44 && z > 30) return "INDUSTRIAL";
  if (x < -35 && z < -28) return "SUBURB";
  return "DOWNTOWN";
}

function showInventory() {
  inventoryOpen = !inventoryOpen;
  document.querySelector("#inventory").classList.toggle("hidden", !inventoryOpen);
  if (inventoryOpen) {
    document.querySelector("#inventory-list").innerHTML = Object.entries(inventory)
      .map(([name, count]) => `<div><span>${name}</span><b>${count}</b></div>`).join("");
    document.exitPointerLock?.();
  } else if (running && !paused) renderer.domElement.requestPointerLock?.();
}

function saveGame(notify = false) {
  const data = {
    position: player.position.toArray(), money: player.money, health: player.health,
    inventory, questIndex, dayClock, weatherCycle,
    blocks: blockGroup.children.map(mesh => ({ p: mesh.position.toArray(), material: mesh.userData.materialIndex }))
  };
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  if (notify) setToast("GAME SAVED");
}
function loadGame() {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (!data) return false;
    if (Array.isArray(data.position) && data.position.length === 3 && data.position.every(Number.isFinite)) player.position.fromArray(data.position);
    if (Number.isFinite(data.money)) player.money = Math.max(0, data.money);
    if (Number.isFinite(data.health)) player.health = Math.min(100, Math.max(0, data.health));
    if (data.inventory && typeof data.inventory === "object") for (const key of Object.keys(inventory)) if (Number.isFinite(data.inventory[key])) inventory[key] = Math.max(0, data.inventory[key]);
    questIndex = Math.min(questSteps.length - 1, Math.max(0, data.questIndex || 0));
    dayClock = Number.isFinite(data.dayClock) ? data.dayClock : 8;
    weatherCycle = data.weatherCycle || 0;
    if (Array.isArray(data.blocks)) for (const block of data.blocks.slice(0, 300)) {
      if (!Array.isArray(block.p) || block.p.length !== 3 || !block.p.every(Number.isFinite)) continue;
      const index = Number.isInteger(block.material) ? block.material % blockMaterials.length : 0;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), blockMaterials[index]);
      mesh.position.fromArray(block.p); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.materialIndex = index; blockGroup.add(mesh);
    }
    if (questIndex < questSteps.length - 1) marker.position.set(questSteps[questIndex].target.x, 0.45, questSteps[questIndex].target.z);
    marker.visible = questIndex < questSteps.length - 1;
    return true;
  } catch (error) {
    console.warn("Save data could not be loaded:", error);
    return false;
  }
}

function startGame(continueSave = false) {
  if (continueSave) loadGame();
  else localStorage.removeItem(SAVE_KEY);
  running = true; paused = false;
  document.querySelector("#overlay").classList.add("hidden");
  document.querySelector("#hud").classList.remove("hidden");
  if (!isTouchDevice) renderer.domElement.requestPointerLock?.();
  setToast(continueSave ? "WELCOME BACK TO BLOCK CITY" : "WELCOME TO BLOCK CITY");
  updateHUD();
}
function pauseGame() {
  if (!running || inventoryOpen) return;
  paused = !paused;
  document.querySelector("#pause-card").classList.toggle("hidden", !paused);
  document.pointerLockElement && document.exitPointerLock();
  if (!paused) renderer.domElement.requestPointerLock?.();
}

function movePlayer(delta) {
  const forward = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
  const right = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
  const direction = new THREE.Vector3();
  if (keys.has("KeyW")) direction.add(forward);
  if (keys.has("KeyS")) direction.sub(forward);
  if (keys.has("KeyD")) direction.add(right);
  if (keys.has("KeyA")) direction.sub(right);
  if (direction.lengthSq()) direction.normalize();
  const sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
  player.speed = THREE.MathUtils.damp(player.speed, direction.length() * (sprint ? 12 : 7), 12, delta);
  player.position.addScaledVector(direction, player.speed * delta);
  player.position.x = THREE.MathUtils.clamp(player.position.x, -SIZE / 2 + 3, SIZE / 2 - 3);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -SIZE / 2 + 3, SIZE / 2 - 3);
  if (keys.has("Space") && onGround) { jumpSpeed = 7.5; onGround = false; }
  player.position.y += jumpSpeed * delta;
  jumpSpeed -= 19 * delta;
  if (player.position.y <= 0) { player.position.y = 0; jumpSpeed = 0; onGround = true; }
  playerRoot.position.copy(player.position);
  if (direction.lengthSq() > 0.01) playerRoot.rotation.y = Math.atan2(direction.x, direction.z);
  const stride = Math.sin(totalTime * 12) * Math.min(0.45, player.speed / 18);
  legs[0].rotation.x = stride; legs[1].rotation.x = -stride;
  body.position.y = 1.25 + (onGround ? Math.abs(stride) * 0.08 : 0);
}

function driveVehicle(delta) {
  const controls = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
  vehicle.userData.speed = THREE.MathUtils.damp(vehicle.userData.speed, controls * vehicle.userData.max, controls ? 1.2 : 2, delta);
  const steer = (keys.has("KeyA") ? 1 : 0) - (keys.has("KeyD") ? 1 : 0);
  vehicle.rotation.y += steer * Math.min(1, Math.abs(vehicle.userData.speed) / 8) * delta * (vehicle.userData.speed >= 0 ? 1 : -1);
  const direction = new THREE.Vector3(Math.sin(vehicle.rotation.y), 0, Math.cos(vehicle.rotation.y));
  vehicle.position.addScaledVector(direction, vehicle.userData.speed * delta);
  vehicle.position.x = THREE.MathUtils.clamp(vehicle.position.x, -SIZE / 2 + 3, SIZE / 2 - 3);
  vehicle.position.z = THREE.MathUtils.clamp(vehicle.position.z, -SIZE / 2 + 3, SIZE / 2 - 3);
  player.position.copy(vehicle.position);
}

function useVehicle() {
  if (inVehicle) {
    inVehicle = false; vehicle.userData.occupied = false;
    const side = new THREE.Vector3(2.2, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), vehicle.rotation.y);
    player.position.copy(vehicle.position).add(side);
    playerRoot.visible = true; vehicle = null;
    document.querySelector("#vehicle-card").classList.add("hidden");
    return;
  }
  const nearest = vehicles.filter(car => !car.userData.occupied)
    .map(car => ({ car, d: car.position.distanceTo(player.position) }))
    .sort((a, b) => a.d - b.d)[0];
  if (!nearest || nearest.d > 5.2) { setToast("MOVE CLOSER TO A VEHICLE"); return; }
  vehicle = nearest.car; inVehicle = true; vehicle.userData.occupied = true;
  playerRoot.visible = false;
  if (vehicle.userData.police) { wantedLevel = Math.min(5, wantedLevel + 2); setToast("STOLEN PATROL CAR · WANTED"); }
  else setToast(`${vehicle.userData.name} · DRIVE`);
}

function getTarget() {
  raycaster.setFromCamera(mouse, camera);
  const candidates = [ground, ...interactables, ...blockGroup.children].filter(mesh => mesh.visible);
  return raycaster.intersectObjects(candidates, false)[0] || null;
}
function mineBlock(event) {
  if (!running || paused || inventoryOpen || event.button !== 0) return;
  const hit = getTarget();
  if (!hit || hit.distance > 10) return;
  if (hit.object.userData.pickup) {
    inventory["City Token"] = (inventory["City Token"] || 0) + 1;
    hit.object.visible = false;
    player.money += 100;
    setToast("CITY TOKEN FOUND  +$100");
    updateHUD(); saveGame(); return;
  }
  if (hit.object.userData.breakable) {
    const obj = hit.object; obj.visible = false;
    inventory[obj.userData.resource || "Stone"] = (inventory[obj.userData.resource || "Stone"] || 0) + 1;
    wantedLevel = Math.min(5, wantedLevel + (obj.name === "BUILDING BLOCK" ? 1 : 0));
    if (wantedLevel) setToast("BLOCK REMOVED · WATCH FOR PATROLS");
    updateHUD(); saveGame();
    return;
  }
  if (blockGroup.children.includes(hit.object)) {
    const index = hit.object.userData.materialIndex ?? 0;
    const name = hotbarItems[index];
    inventory[name] = (inventory[name] || 0) + 1;
    blockGroup.remove(hit.object);
    hit.object.geometry.dispose();
    updateHUD(); saveGame();
  }
}
function placeBlock(event) {
  if (!running || paused || inventoryOpen || event.button !== 2) return;
  const item = hotbarItems[selectedSlot];
  if ((inventory[item] || 0) < 1) { setToast(`NO ${item.toUpperCase()} BLOCKS`); return; }
  const hit = getTarget();
  if (!hit || hit.distance > 24) { setToast("AIM AT A SURFACE TO BUILD"); return; }
  const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  const point = hit.point.clone().addScaledVector(normal, 1.02);
  const position = new THREE.Vector3(Math.round(point.x / 2) * 2, Math.max(1, Math.round(point.y / 2) * 2), Math.round(point.z / 2) * 2);
  if (position.distanceTo(player.position.clone().add(new THREE.Vector3(0, 1, 0))) < 1.5) {
    position.x = Math.round((player.position.x + Math.sin(playerRoot.rotation.y) * 3) / 2) * 2;
    position.z = Math.round((player.position.z + Math.cos(playerRoot.rotation.y) * 3) / 2) * 2;
  }
  if (position.distanceTo(player.position.clone().add(new THREE.Vector3(0, 1, 0))) < 1.5) { setToast("TOO CLOSE TO PLACE"); return; }
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), blockMaterials[selectedSlot]);
  mesh.position.copy(position); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.materialIndex = selectedSlot;
  blockGroup.add(mesh); inventory[item]--;
  updateHUD(); saveGame();
}

function updateQuest() {
  const step = questSteps[questIndex];
  if (!step.target) return;
  if (player.position.distanceTo(step.target) < 4.5) {
    player.money += step.reward; questIndex++;
    marker.visible = questIndex === 0;
    if (questIndex === 1) marker.position.set(-67, 0.45, -10);
    if (questIndex === 2) marker.position.set(92, 0.45, -6);
    if (questIndex >= 3) marker.visible = false;
    else marker.visible = true;
    setToast(`JOB COMPLETE  +$${step.reward}`);
    updateHUD(); saveGame();
  }
}

function updateMinimap() {
  const canvas = document.querySelector("#minimap");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 160, 160);
  ctx.fillStyle = "rgba(17,27,30,.87)"; ctx.fillRect(0, 0, 160, 160);
  ctx.strokeStyle = "rgba(186,201,183,.2)"; ctx.lineWidth = 3;
  for (let i = 10; i < 160; i += 24) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 160); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(160, i); ctx.stroke(); }
  ctx.fillStyle = "#487453"; ctx.fillRect(91, 83, 27, 27);
  ctx.fillStyle = "#d5b66d"; ctx.fillRect(139, 14, 15, 132);
  const px = THREE.MathUtils.mapLinear(player.position.x, -120, 120, 5, 155);
  const pz = THREE.MathUtils.mapLinear(player.position.z, -120, 120, 5, 155);
  const target = questSteps[questIndex].target;
  if (target) { ctx.fillStyle = "#71e5db"; ctx.beginPath(); ctx.arc(THREE.MathUtils.mapLinear(target.x, -120, 120, 5, 155), THREE.MathUtils.mapLinear(target.z, -120, 120, 5, 155), 3.5, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "#f0c75d"; ctx.beginPath(); ctx.arc(px, pz, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#ffe4a0"; ctx.lineWidth = 1; ctx.stroke();
}

function updateEnvironment(delta) {
  dayClock = (dayClock + delta / 210) % 24;
  const daylight = Math.max(0, Math.sin((dayClock - 6) / 12 * Math.PI));
  sunlight.intensity = 0.22 + daylight * 3.0;
  scene.background.set(daylight < 0.12 ? "#18253b" : daylight < 0.42 ? "#d28d70" : "#9cc5d1");
  scene.fog.color.copy(scene.background);
  sunlight.color.set(daylight < 0.2 ? "#819acb" : "#fff1d2");
  const hours = Math.floor(dayClock).toString().padStart(2, "0");
  const minutes = Math.floor((dayClock % 1) * 60).toString().padStart(2, "0");
  document.querySelector("#time").textContent = `${hours}:${minutes}`;
  if (Math.floor(totalTime / 55) > weatherCycle) {
    weatherCycle = Math.floor(totalTime / 55);
    const rainy = weatherCycle % 3 === 1;
    document.querySelector("#weather").textContent = rainy ? "LIGHT RAIN" : "CLEAR";
    document.querySelector("#weather-icon").textContent = rainy ? "☂" : daylight < 0.2 ? "☾" : "☀";
    scene.fog.far = rainy ? 170 : 245;
    scene.fog.color.set(rainy ? "#7f9699" : (daylight < 0.12 ? "#18253b" : "#9cc5d1"));
    scene.background.copy(scene.fog.color);
  }
}

function updateCamera(delta) {
  const focus = inVehicle ? vehicle.position.clone().add(new THREE.Vector3(0, 1.2, 0)) : player.position.clone().add(new THREE.Vector3(0, 1.25, 0));
  const distance = inVehicle ? 10 : 8;
  const target = focus.clone().add(new THREE.Vector3(Math.sin(cameraYaw) * distance, distance * (0.32 + cameraPitch), Math.cos(cameraYaw) * distance));
  camera.position.lerp(target, 1 - Math.exp(-7 * delta));
  camera.lookAt(focus);
}

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const delta = Math.min((now - lastFrame) / 1000, 0.045);
  lastFrame = now;
  if (running && !paused && !inventoryOpen) {
    totalTime += delta; autosaveTimer += delta;
    if (inVehicle) driveVehicle(delta); else movePlayer(delta);
    updateQuest();
    updateEnvironment(delta);
    for (const npc of npcs) {
      const p = npc.userData.phase + totalTime * 0.25;
      npc.position.x = npc.userData.origin.x + Math.cos(p) * 2.8;
      npc.position.z = npc.userData.origin.z + Math.sin(p * 0.7) * 2.8;
      npc.rotation.y = Math.atan2(-Math.sin(p), -Math.cos(p * 0.7));
    }
    marker.rotation.z += delta * 0.7;
    for (const item of questMarkers) if (item.visible) item.rotation.y += delta * 1.7;
    if (toastTimer > 0) { toastTimer -= delta; if (toastTimer <= 0) document.querySelector("#toast").classList.remove("show"); }
    if (autosaveTimer > 18) { saveGame(); autosaveTimer = 0; }
    if (Math.floor(totalTime) % 5 === 0) updateHUD();
    if (Math.floor(totalTime) % 2 === 0) updateMinimap();
  }
  updateCamera(delta);
  renderer.render(scene, camera);
}
animate();

document.querySelector("#new-game").addEventListener("click", () => startGame(false));
document.querySelector("#continue-game").addEventListener("click", () => startGame(true));
document.querySelector("#resume").addEventListener("click", pauseGame);
document.querySelector("#save-game").addEventListener("click", () => saveGame(true));
document.querySelector("#quality-toggle").addEventListener("click", event => {
  qualityHigh = !qualityHigh;
  renderer.setPixelRatio(Math.min(devicePixelRatio, qualityHigh ? 1.7 : 1));
  sunlight.castShadow = qualityHigh;
  renderer.shadowMap.enabled = qualityHigh;
  renderer.shadowMap.needsUpdate = true;
  event.currentTarget.textContent = `GRAPHICS: ${qualityHigh ? "HIGH" : "LOW"}`;
});
document.querySelector("#hotbar").addEventListener("click", event => {
  const button = event.target.closest("[data-slot]");
  if (button) { selectedSlot = Number(button.dataset.slot); updateHUD(); }
});
renderer.domElement.addEventListener("click", () => {
  if (isTouchDevice) return;
  if (running && !paused && !inventoryOpen && document.pointerLockElement !== renderer.domElement) renderer.domElement.requestPointerLock?.();
});
renderer.domElement.addEventListener("mousedown", mineBlock);
renderer.domElement.addEventListener("contextmenu", event => event.preventDefault());
renderer.domElement.addEventListener("mouseup", placeBlock);
document.addEventListener("pointerlockchange", () => {
  if (isTouchDevice) return;
  if (document.pointerLockElement !== renderer.domElement && running && !paused && !inventoryOpen) paused = true;
  if (paused) document.querySelector("#pause-card").classList.remove("hidden");
});
document.addEventListener("mousemove", event => {
  if (isTouchDevice) return;
  if (document.pointerLockElement !== renderer.domElement) return;
  cameraYaw -= event.movementX * 0.0025;
  cameraPitch = THREE.MathUtils.clamp(cameraPitch - event.movementY * 0.0018, -0.12, 0.72);
});
document.addEventListener("keydown", event => {
  if (["Space", "Tab"].includes(event.code)) event.preventDefault();
  if (event.code === "Escape" && running) { if (inventoryOpen) showInventory(); else pauseGame(); return; }
  if (!running) return;
  if (event.code === "Tab" && !event.repeat) { showInventory(); return; }
  if (inventoryOpen) return;
  keys.add(event.code);
  if (event.code === "KeyE" && !event.repeat) useVehicle();
  if (event.code === "KeyM" && !event.repeat) { document.querySelector("#minimap").classList.toggle("map-large"); }
  if (event.code === "KeyR" && !event.repeat) {
    radioOn = !radioOn; setToast(radioOn ? "RADIO ON · BLOCK CITY FM" : "RADIO OFF");
  }
  if (/^Digit[1-4]$/.test(event.code)) { selectedSlot = Number(event.code.slice(-1)) - 1; updateHUD(); }
});
document.addEventListener("keyup", event => keys.delete(event.code));
window.addEventListener("blur", () => keys.clear());
window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});
window.addEventListener("beforeunload", () => { if (running) saveGame(); });

if (isTouchDevice) {
  const joystick = document.querySelector("#joystick");
  const knob = document.querySelector("#joystick-knob");
  const joystickCodes = ["KeyW", "KeyS", "KeyA", "KeyD"];
  let joystickPointer = null;

  function updateJoystick(event) {
    const rect = joystick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = event.clientX - cx;
    let dy = event.clientY - cy;
    const length = Math.hypot(dx, dy);
    const radius = rect.width * 0.34;
    if (length > radius) { dx = dx / length * radius; dy = dy / length * radius; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    joystickCodes.forEach(code => keys.delete(code));
    if (dy < -18) keys.add("KeyW");
    if (dy > 18) keys.add("KeyS");
    if (dx < -18) keys.add("KeyA");
    if (dx > 18) keys.add("KeyD");
  }

  joystick.addEventListener("pointerdown", event => {
    joystickPointer = event.pointerId;
    joystick.setPointerCapture(event.pointerId);
    updateJoystick(event);
  });
  joystick.addEventListener("pointermove", event => {
    if (event.pointerId === joystickPointer) updateJoystick(event);
  });
  function resetJoystick(event) {
    if (event.pointerId !== joystickPointer) return;
    joystickPointer = null;
    knob.style.transform = "";
    joystickCodes.forEach(code => keys.delete(code));
  }
  joystick.addEventListener("pointerup", resetJoystick);
  joystick.addEventListener("pointercancel", resetJoystick);

  let lookPointer = null;
  let lookX = 0;
  let lookY = 0;
  renderer.domElement.addEventListener("pointerdown", event => {
    if (event.pointerType !== "touch" || event.clientX < innerWidth * 0.38) return;
    lookPointer = event.pointerId;
    lookX = event.clientX;
    lookY = event.clientY;
    renderer.domElement.setPointerCapture(event.pointerId);
  });
  renderer.domElement.addEventListener("pointermove", event => {
    if (event.pointerId !== lookPointer) return;
    cameraYaw -= (event.clientX - lookX) * 0.006;
    cameraPitch = THREE.MathUtils.clamp(cameraPitch - (event.clientY - lookY) * 0.004, -0.12, 0.72);
    lookX = event.clientX;
    lookY = event.clientY;
  });
  function resetLook(event) {
    if (event.pointerId === lookPointer) lookPointer = null;
  }
  renderer.domElement.addEventListener("pointerup", resetLook);
  renderer.domElement.addEventListener("pointercancel", resetLook);

  document.querySelector("#touch-jump").addEventListener("pointerdown", event => {
    event.preventDefault();
    keys.add("Space");
  });
  document.querySelector("#touch-jump").addEventListener("pointerup", () => keys.delete("Space"));
  document.querySelector("#touch-enter").addEventListener("click", useVehicle);
  document.querySelector("#touch-mine").addEventListener("click", () => mineBlock({ button: 0 }));
  document.querySelector("#touch-place").addEventListener("click", () => placeBlock({ button: 2 }));
}
updateHUD();
