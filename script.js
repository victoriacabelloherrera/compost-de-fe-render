// ==========================================
// 0. MEDIDAS (en metros) - editá acá para ajustar la obra
// ==========================================
const PED_W = 0.60;          // ancho del pedestal
const PED_D = 0.60;          // profundidad del pedestal
const PED_H = 1.05;          // alto del pedestal
const AB_W = 0.36;           // ancho de la abertura
const AB_H = 0.36;           // alto de la abertura
const AB_D = 0.38;           // profundidad de la abertura
const AB_Y0 = 0.34;          // altura del piso de la abertura
const AB_Y1 = AB_Y0 + AB_H;  // techo de la abertura
const BUSTO_Z = -0.14;       // posición del busto sobre la tapa (hacia el fondo)
const MANO_X = 0.08;          // posición de la mano (más a la derecha)
const MANO_Z = 0.26;
// Habitación (metros)
// Simétrica respecto del pedestal (que está en x=0, z=0) para que la obra quede en el centro
const SALA = { x0: -2.5, x1: 2.5, z0: -2.5, z1: 2.5, alto: 2.6 };
const IMP_X = -0.17;         // posición de la impresora (a la izquierda de la mano)
const IMP_Z = 0.20;         // posición de la muñeca de la mano térmica (hacia el frente)

// 1. Escena, Cámara y Renderizador
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070410);
scene.fog = new THREE.FogExp2(0x070410, 0.018);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.05, 100);
camera.position.set(1.7, 1.45, 2.4);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById('canvas-container').appendChild(renderer.domElement);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.85, 0.05);   // centro visual de la obra (pedestal + busto)
controls.enableDamping = true;
controls.minDistance = 0.5;
controls.maxDistance = 8;

// UI Sliders
const zoomSlider = document.getElementById('zoomSlider');
if (zoomSlider) {
  zoomSlider.addEventListener('input', (e) => {
    const zoomVal = parseFloat(e.target.value);
    const direction = new THREE.Vector3().subVectors(camera.position, controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(direction, zoomVal);
  });
}

const lightSlider = document.getElementById('lightSlider');
let proyector = null;
if (lightSlider) {
  lightSlider.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    if (proyector) {
      proyector.spotLight.intensity = val;
      proyector.coneMesh.material.opacity = val * 0.007;
    }
  });
}

// 2. Iluminación
const ambientLight = new THREE.AmbientLight(0x2d2246, 0.72);
scene.add(ambientLight);

const mainLight = new THREE.DirectionalLight(0x9b6ee0, 0.42);
mainLight.position.set(2, 5, 3);
mainLight.castShadow = true;
mainLight.shadow.mapSize.set(2048, 2048);
mainLight.shadow.bias = -0.0005;
Object.assign(mainLight.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 15 });
scene.add(mainLight);

// Luz frontal suave para leer rasgos sin tapar el efecto RGB trasero
const fillLight = new THREE.DirectionalLight(0xfff4e8, 0.42);
fillLight.position.set(-2.2, 2.2, 2.8);
scene.add(fillLight);

// 3. Piso y rejillas
const floorMat = new THREE.MeshStandardMaterial({ color: 0x0c0817, roughness: 0.72, metalness: 0.15 });
const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 64), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const gridDark = new THREE.GridHelper(8, 32, 0x4a148c, 0x1a0733);
gridDark.position.y = 0.002;
scene.add(gridDark);

// ==========================================
// 4. PEDESTAL CON ABERTURA FRONTAL
// ==========================================
const matBlanco = new THREE.MeshStandardMaterial({ color: 0xf2f1ee, roughness: 0.62, metalness: 0.02 });
const matInterior = new THREE.MeshStandardMaterial({ color: 0x0d0d12, roughness: 0.92, side: THREE.DoubleSide });

function caja(w, h, d, x, y, z, mat = matBlanco, grupo = scene) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  grupo.add(m);
  return m;
}

const pedestal = new THREE.Group();
scene.add(pedestal);

const sideW = (PED_W - AB_W) / 2;
const backD = PED_D - AB_D;

caja(PED_W, AB_Y0, PED_D, 0, AB_Y0 / 2, 0, matBlanco, pedestal);                                      // bloque inferior
caja(PED_W, PED_H - AB_Y1, PED_D, 0, (AB_Y1 + PED_H) / 2, 0, matBlanco, pedestal);                     // bloque superior (tapa)
caja(sideW, AB_H, PED_D, -(AB_W / 2 + sideW / 2), AB_Y0 + AB_H / 2, 0, matBlanco, pedestal);           // pilar izq.
caja(sideW, AB_H, PED_D, (AB_W / 2 + sideW / 2), AB_Y0 + AB_H / 2, 0, matBlanco, pedestal);            // pilar der.
caja(AB_W, AB_H, backD, 0, AB_Y0 + AB_H / 2, -PED_D / 2 + backD / 2, matBlanco, pedestal);             // fondo

const zFrente = PED_D / 2, zFondo = zFrente - AB_D, zMed = (zFrente + zFondo) / 2;
const e = 0.002;
function panelInt(w, h, x, y, z, rx, ry) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), matInterior);
  p.position.set(x, y, z); p.rotation.set(rx, ry, 0);
  pedestal.add(p);
}
panelInt(AB_W, AB_D, 0, AB_Y0 + e, zMed, -Math.PI / 2, 0);
panelInt(AB_W, AB_D, 0, AB_Y1 - e, zMed, Math.PI / 2, 0);
panelInt(AB_W, AB_H, 0, AB_Y0 + AB_H / 2, zFondo + e, 0, 0);
panelInt(AB_D, AB_H, -AB_W / 2 + e, AB_Y0 + AB_H / 2, zMed, 0, Math.PI / 2);
panelInt(AB_D, AB_H, AB_W / 2 - e, AB_Y0 + AB_H / 2, zMed, 0, -Math.PI / 2);

const LUZ_INT_BASE = 0.35;
const luzInterior = new THREE.PointLight(0xfff0dd, LUZ_INT_BASE, 1.4, 2);
luzInterior.position.set(0, AB_Y1 - 0.05, zMed + 0.05);
scene.add(luzInterior);

// ==========================================
// 5. WEBCAM DENTRO DE LA ABERTURA
// ==========================================
const webcam = new THREE.Group();
const matCamCuerpo = new THREE.MeshStandardMaterial({ color: 0x1b1b20, roughness: 0.4, metalness: 0.6 });
const matLente = new THREE.MeshStandardMaterial({ color: 0x050a18, roughness: 0.05, metalness: 0.9 });
const ledMat = new THREE.MeshBasicMaterial({ color: 0x00ff66 });

const soporte = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.04), matCamCuerpo);
soporte.position.set(0, AB_Y1 - 0.006, zFondo + 0.11);
scene.add(soporte);
const brazo = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 10), matCamCuerpo);
brazo.position.set(0, AB_Y1 - 0.035, zFondo + 0.11);
scene.add(brazo);

const camCuerpoGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.032, 24);
camCuerpoGeo.rotateX(Math.PI / 2);
webcam.add(new THREE.Mesh(camCuerpoGeo, matCamCuerpo));

const anilloGeo = new THREE.TorusGeometry(0.012, 0.003, 12, 24);
const anillo = new THREE.Mesh(anilloGeo, new THREE.MeshStandardMaterial({ color: 0x888890, metalness: 0.9, roughness: 0.3 }));
anillo.position.z = 0.017;
webcam.add(anillo);

const lenteGeo = new THREE.SphereGeometry(0.01, 20, 14);
const lente = new THREE.Mesh(lenteGeo, matLente);
lente.scale.z = 0.5;
lente.position.z = 0.016;
webcam.add(lente);

const led = new THREE.Mesh(new THREE.SphereGeometry(0.0025, 8, 8), ledMat);
led.position.set(0, 0.014, 0.012);
webcam.add(led);

const FOV_LARGO = 0.30;
const FOV_RADIO = FOV_LARGO * Math.tan(THREE.MathUtils.degToRad(28));
const fovGeo = new THREE.ConeGeometry(FOV_RADIO, FOV_LARGO, 32, 1, true);
fovGeo.translate(0, -FOV_LARGO / 2, 0);
fovGeo.rotateX(-Math.PI / 2);
const fovMesh = new THREE.Mesh(fovGeo, new THREE.MeshBasicMaterial({
  color: 0x00ffff, transparent: true, opacity: 0.12, side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending, depthWrite: false
}));
fovMesh.position.z = 0.02;
fovMesh.visible = false;
webcam.add(fovMesh);

webcam.position.set(0, AB_Y1 - 0.075, zFondo + 0.11);
webcam.rotation.x = Math.PI / 2 - 0.25;
scene.add(webcam);

// ==========================================
// 6. BUSTO ESCULTÓRICO (simétrico, con mentón marcado y yeso suave)
// ==========================================
function hash3(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (p, q, t) => p + (q - p) * t;
  return L(
    L(L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
    L(L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v),
    w);
}

const ACABADO_YESO = 0.14;
function relieveYeso(x, y, z) {
  if (ACABADO_YESO === 0) return 0;
  const ax = Math.abs(x);
  const n = vnoise(ax * 14 + 3, y * 14 + 1, z * 14 + 5) - 0.5;
  return n * 0.0032 * ACABADO_YESO;
}

function tonoYeso(x, y, z, desp) {
  const ax = Math.abs(x);
  const mancha = vnoise(ax * 12 + 5, y * 12, z * 12 + 2) - 0.5;
  const polvo = vnoise(ax * 45, y * 45 + 3, z * 45) - 0.5;
  const t = 0.965 + mancha * 0.04 + polvo * 0.02 + desp * 9;
  return Math.min(1, Math.max(0.80, t));
}

function texturaYeso(tam, semilla) {
  const c = document.createElement('canvas');
  c.width = c.height = tam;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(tam, tam);
  const h = (ix, iy, p) => {
    const s = Math.sin(((ix % p + p) % p) * 127.1 + ((iy % p + p) % p) * 311.7 + semilla * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const vn = (x, y, p) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = h(xi, yi, p), b = h(xi + 1, yi, p), c2 = h(xi, yi + 1, p), d = h(xi + 1, yi + 1, p);
    return a + (b - a) * u + (c2 - a) * v + (a - b - c2 + d) * u * v;
  };
  for (let j = 0; j < tam; j++) {
    for (let i = 0; i < tam; i++) {
      const u = i / tam, v = j / tam;
      let n = 0;
      n += vn(u * 8, v * 8, 8) * 0.30;
      n += vn(u * 24, v * 24, 24) * 0.25;
      n += vn(u * 64, v * 64, 64) * 0.20;
      n += vn(u * 160, v * 160, 160) * 0.15;
      n += vn(u * 380, v * 380, 380) * 0.10;
      const poro = vn(u * 130 + 3, v * 130 + 7, 130) > 0.94 ? -0.22 : 0;
      const val = Math.min(1, Math.max(0, n + poro));
      const k = (j * tam + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.round(val * 255);
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = 8;
  return tex;
}

const ROSTRO = { ojos: true, boca: true, orejas: true };
const G = (v, sg) => Math.exp(-(v * v) / (2 * sg * sg));
const sstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

function rasgos(x, y, z) {
  const ax = Math.abs(x);
  const cara = sstep(0.015, 0.065, z);
  let d = 0;

  d += 0.0040 * G(y - 0.068, 0.026) * G(ax, 0.048);
  d += 0.0050 * G(y - 0.032, 0.0065) * G(ax - 0.031, 0.019);
  d += 0.0026 * G(y - 0.030, 0.010) * G(ax, 0.011);
  d -= 0.0020 * G(y - 0.018, 0.007) * G(ax, 0.009);

  if (ROSTRO.ojos) {
    const ex = 0.0315, ey = 0.012;
    const dxEye = (ax - ex) / 0.0145;
    const dyEye = (y - ey) / 0.0078;
    const rEye = Math.hypot(dxEye, dyEye);

    d -= 0.0080 * G(y - 0.013, 0.011) * G(ax - ex, 0.017);
    if (rEye < 1.05) {
      d += 0.0065 * Math.sqrt(Math.max(0, 1 - Math.min(1, rEye * rEye)));
    }
    const curvaParpadoSup = ey + 0.0038 * (1 - Math.pow((ax - ex) / 0.015, 2));
    d += 0.0045 * G(y - curvaParpadoSup, 0.0022) * G(ax - ex, 0.0145);
    d -= 0.0022 * G(y - (curvaParpadoSup + 0.0042), 0.0018) * G(ax - ex, 0.014);
    const curvaParpadoInf = ey - 0.0034 * (1 - Math.pow((ax - ex) / 0.014, 2));
    d += 0.0028 * G(y - curvaParpadoInf, 0.0020) * G(ax - ex, 0.0135);
    d -= 0.0022 * G(ax - (ex - 0.013), 0.003) * G(y - (ey - 0.001), 0.003);
  }

  d -= 0.0028 * G(y - 0.025, 0.018) * G(ax - 0.064, 0.012);
  d += 0.0058 * G(y + 0.005, 0.015) * G(ax - 0.047, 0.015);
  d -= 0.0032 * G(y + 0.040, 0.016) * G(ax - 0.043, 0.014);

  d += 0.0058 * G(y + 0.033, 0.0055) * G(ax - 0.0125, 0.0055);
  d -= 0.0032 * G(y + 0.032, 0.004) * G(ax - 0.0165, 0.003);
  d -= 0.0042 * G(y + 0.041, 0.0032) * G(ax - 0.0075, 0.0035);

  if (ROSTRO.boca) {
    d -= 0.0020 * G(y + 0.049, 0.0055) * G(ax, 0.0035);
    d += 0.0013 * G(y + 0.049, 0.0055) * G(ax - 0.0045, 0.0025);

    const arcoCupido = 0.0014 * Math.cos(Math.min(Math.PI, (ax / 0.008) * Math.PI));
    const yLabSup = -0.0565 + (ax < 0.008 ? arcoCupido : 0);
    d += 0.0050 * G(y - yLabSup, 0.0042) * G(ax, 0.0175);
    d += 0.0015 * G(y + 0.058, 0.0035) * G(ax, 0.0055);

    d -= 0.0040 * G(y + 0.0625, 0.0022) * G(ax, 0.020);
    d -= 0.0034 * G(y + 0.063, 0.0035) * G(ax - 0.0205, 0.004);

    d += 0.0054 * G(y + 0.069, 0.0050) * G(ax, 0.0155);
    d -= 0.0056 * G(y + 0.079, 0.0048) * G(ax, 0.018);
  }

  d += 0.0095 * G(y + 0.095, 0.011) * G(ax, 0.021);
  d *= cara;

  if (ROSTRO.orejas) {
    const lado = sstep(0.055, 0.074, ax);
    const oz = z + 0.008, oy = y + 0.006;
    const pabellon = 0.013 * G(oz, 0.015) * G(oy, 0.026);
    const concha = -0.0065 * G(oz - 0.002, 0.007) * G(oy + 0.002, 0.013);
    const lobulo = 0.005 * G(oz + 0.002, 0.008) * G(oy + 0.024, 0.008);
    d += lado * (pabellon + concha + lobulo);
  }
  return d;
}

function detallesTorso(x, y, z) {
  const ax = Math.abs(x);
  const frente = sstep(0.0, 0.04, z), espalda = sstep(0.0, 0.04, -z);
  let d = 0;

  let f = 0;
  const yc = 0.150 + 0.12 * Math.max(0, ax - 0.02);
  f += 0.0042 * G(y - yc, 0.0065) * sstep(0.015, 0.04, ax) * (1 - sstep(0.12, 0.17, ax));
  f -= 0.0042 * G(y - 0.172, 0.008) * G(ax, 0.012);
  f += 0.0042 * G(ax - (0.012 + (y - 0.18) * 0.16), 0.0065) * sstep(0.17, 0.20, y) * (1 - sstep(0.31, 0.35, y));
  f += 0.0038 * G(ax - 0.062, 0.035) * G(y - 0.085, 0.032);
  f -= 0.0032 * G(ax, 0.007) * sstep(0.02, 0.05, y) * (1 - sstep(0.14, 0.16, y));
  d += f * frente;

  let b = 0;
  b += 0.0040 * G(ax - 0.070, 0.035) * G(y - 0.105, 0.035);
  b += 0.0040 * G(ax - 0.050, 0.030) * G(y - 0.170, 0.020);
  b -= 0.0035 * G(ax, 0.007) * sstep(0.02, 0.05, y) * (1 - sstep(0.17, 0.19, y));
  d += b * espalda;

  d += 0.0080 * G(ax - 0.205, 0.030) * G(y - 0.100, 0.040);
  d += 0.0040 * G(ax - 0.150, 0.030) * G(y - 0.145, 0.025);
  d += 0.0040 * G(ax - 0.085, 0.030) * G(y - 0.200, 0.020);
  d -= 0.0030 * G(ax - 0.130, 0.008) * G(y - 0.085, 0.030) * frente;
  return d;
}

const bumpYeso = texturaYeso(512, 42);
const matYeso = new THREE.MeshStandardMaterial({
  color: 0xf6f4ef,
  roughness: 0.64,
  metalness: 0.03,
  vertexColors: true,
  bumpMap: bumpYeso,
  bumpScale: 0.0016
});

const busto = new THREE.Group();
const HR = { x: 0.079, y: 0.112, z: 0.102 };
const CABEZA_MENTON = 0.026;
const CABEZA_Y = 0.382;

const cabezaGeo = new THREE.SphereGeometry(1, 320, 240, -Math.PI / 2);
const cp = cabezaGeo.attributes.position;
const cabezaColores = new Float32Array(cp.count * 3);

for (let i = 0; i < cp.count; i++) {
  const ux = cp.getX(i), uy = cp.getY(i), uz = cp.getZ(i);
  const axU = Math.abs(ux);
  let y = uy * HR.y;
  const t = Math.max(0, -y / HR.y);

  let x = ux * HR.x * (1 - 0.22 * Math.pow(t, 2.1));
  let z = uz * HR.z;

  if (z > 0) {
    z *= (1 - 0.08 * t);
  } else {
    const nuca = G(y - 0.015, 0.055);
    z -= 0.012 * nuca * (-uz);
    z *= (1 - 0.34 * Math.pow(t, 1.5));
  }

  if (y < -0.02 && y > -0.095 && z > -0.02 && z < 0.055) {
    const anguloMand = G(y + 0.052, 0.018) * G(z - 0.01, 0.022);
    x += Math.sign(ux) * 0.006 * anguloMand;
  }

  if (z > 0 && y < 0.035 && y > -0.052) {
    const frenteNariz = sstep(0.02, 0.07, z);
    const puente = sstep(0.028, 0.005, y) * (1 - sstep(-0.026, -0.044, y));
    const anchoPuente = 0.0055 + 0.0045 * sstep(0.015, -0.032, y);
    const dorso = 0.021 * puente * G(x, anchoPuente);
    const punta = 0.0075 * G(y + 0.029, 0.0075) * G(x, 0.0075);
    z += (dorso + punta) * frenteNariz;
  }

  if (z > -0.01 && y < -0.050) {
    const frente = sstep(0.01, 0.06, z);
    const menton = G(axU * HR.x, 0.024) * G(y + 0.096, 0.018) * frente;
    z += CABEZA_MENTON * menton;
    y -= CABEZA_MENTON * 0.32 * menton;
  }

  const d = rasgos(x, y, z) + relieveYeso(x, y, z);
  cp.setXYZ(i, x + ux * d, y + uy * d, z + uz * d);
  const tono = tonoYeso(x, y, z, d);
  cabezaColores[i * 3] = tono;
  cabezaColores[i * 3 + 1] = tono * 0.995;
  cabezaColores[i * 3 + 2] = tono * 0.985;
}
cabezaGeo.setAttribute('color', new THREE.BufferAttribute(cabezaColores, 3));
cabezaGeo.computeVertexNormals();

const cabeza = new THREE.Mesh(cabezaGeo, matYeso);
cabeza.castShadow = true;
cabeza.receiveShadow = true;
cabeza.position.set(0, CABEZA_Y, 0.012);
cabeza.rotation.set(0.05, -0.22, 0.0);
busto.add(cabeza);

const KY = [0, 0.04, 0.08, 0.12, 0.16, 0.19, 0.22, 0.25, 0.30, 0.35, 0.40];
const KX = [0.185, 0.21, 0.225, 0.215, 0.17, 0.11, 0.062, 0.047, 0.044, 0.044, 0.046];
const KZ = [0.105, 0.112, 0.112, 0.105, 0.088, 0.068, 0.055, 0.049, 0.046, 0.046, 0.048];
const curvaTorso = new THREE.CatmullRomCurve3(KY.map((y, i) => new THREE.Vector3(y, KX[i], KZ[i])), false, 'catmullrom', 0.5);
const muestras = curvaTorso.getPoints(240);

function perfilEn(y) {
  for (let i = 0; i < muestras.length - 1; i++) {
    if (y <= muestras[i + 1].x) {
      const t = (y - muestras[i].x) / (muestras[i + 1].x - muestras[i].x || 1);
      return [muestras[i].y + (muestras[i + 1].y - muestras[i].y) * t, muestras[i].z + (muestras[i + 1].z - muestras[i].z) * t];
    }
  }
  const u = muestras[muestras.length - 1];
  return [u.y, u.z];
}

const anillos = [];
for (let i = 0; i <= 150; i++) anillos.push(new THREE.Vector2(1, (i / 150) * 0.40));
const torsoGeo = new THREE.LatheGeometry(anillos, 320, Math.PI);
const tp = torsoGeo.attributes.position;
const torsoColores = new Float32Array(tp.count * 3);

for (let i = 0; i < tp.count; i++) {
  const ux = tp.getX(i), y = tp.getY(i), uz = tp.getZ(i);
  const [rx, rz] = perfilEn(y);
  const [rx1, rz1] = perfilEn(y + 0.002), [rx0, rz0] = perfilEn(Math.max(0, y - 0.002));
  const rxp = (rx1 - rx0) / 0.004, rzp = (rz1 - rz0) / 0.004;
  const x = ux * rx;
  const zOffset = sstep(0.18, 0.38, y) * 0.012;
  const z = uz * rz + zOffset;

  let Nx = rz * ux, Ny = -(rz * rxp * ux * ux + rx * rzp * uz * uz), Nz = rx * uz;
  const Nl = Math.hypot(Nx, Ny, Nz) || 1;
  Nx /= Nl; Ny /= Nl; Nz /= Nl;

  const d = relieveYeso(x, y, z) + detallesTorso(x, y, z);
  tp.setXYZ(i, x + Nx * d, y + Ny * d, z + Nz * d);
  const tono = tonoYeso(x, y, z, d);
  torsoColores[i * 3] = tono;
  torsoColores[i * 3 + 1] = tono * 0.995;
  torsoColores[i * 3 + 2] = tono * 0.985;
}
torsoGeo.setAttribute('color', new THREE.BufferAttribute(torsoColores, 3));
torsoGeo.computeVertexNormals();

const torso = new THREE.Mesh(torsoGeo, matYeso);
torso.castShadow = true;
torso.receiveShadow = true;
busto.add(torso);

busto.position.set(0, PED_H, BUSTO_Z);
scene.add(busto);

// ==========================================
// 7. SUPERFICIE TÉRMICA CON FORMA DE MANO
// ==========================================
function capsula(w, l) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, l);
  s.absarc(0, l, w / 2, Math.PI, 0, true);
  s.lineTo(w / 2, 0);
  s.closePath();
  return s;
}

function rectRedondeado(w, h, r) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, 0);
  s.lineTo(w / 2 - r, 0);
  s.absarc(w / 2 - r, r, r, -Math.PI / 2, 0, false);
  s.lineTo(w / 2, h - r);
  s.absarc(w / 2 - r, h - r, r, 0, Math.PI / 2, false);
  s.lineTo(-w / 2 + r, h);
  s.absarc(-w / 2 + r, h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-w / 2, r);
  s.absarc(-w / 2 + r, r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

const matMano = new THREE.MeshStandardMaterial({
  color: 0x18121e, roughness: 0.22, metalness: 0.35,
  emissive: 0xb066ff, emissiveIntensity: 0.75
});
const mano = new THREE.Group();
const extrusion = { depth: 0.004, bevelEnabled: false };
function parteMano(shape, x, y, rotZ = 0) {
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, extrusion), matMano);
  m.position.set(x, y, 0);
  m.rotation.z = rotZ;
  mano.add(m);
}

parteMano(rectRedondeado(0.088, 0.092, 0.022), 0, 0);
parteMano(capsula(0.02, 0.062), -0.033, 0.078);
parteMano(capsula(0.02, 0.072), -0.011, 0.082);
parteMano(capsula(0.02, 0.064), 0.011, 0.078);
parteMano(capsula(0.019, 0.046), 0.033, 0.068);
parteMano(capsula(0.023, 0.05), -0.036, 0.02, 0.8);

const FX0 = -0.10, FX1 = 0.062, FY0 = -0.016, FY1 = 0.172, BORDE = 0.004;
const placaShape = new THREE.Shape();
placaShape.moveTo(FX0, FY0); placaShape.lineTo(FX1, FY0); placaShape.lineTo(FX1, FY1); placaShape.lineTo(FX0, FY1); placaShape.closePath();
const placa = new THREE.Mesh(new THREE.ExtrudeGeometry(placaShape, { depth: 0.001, bevelEnabled: false }),
  new THREE.MeshStandardMaterial({ color: 0x0e0a0c, roughness: 0.3, metalness: 0.3 }));
mano.add(placa);

const bordeShape = new THREE.Shape();
bordeShape.moveTo(FX0, FY0); bordeShape.lineTo(FX1, FY0); bordeShape.lineTo(FX1, FY1); bordeShape.lineTo(FX0, FY1); bordeShape.closePath();
const hueco = new THREE.Path();
hueco.moveTo(FX0 + BORDE, FY0 + BORDE); hueco.lineTo(FX0 + BORDE, FY1 - BORDE); hueco.lineTo(FX1 - BORDE, FY1 - BORDE); hueco.lineTo(FX1 - BORDE, FY0 + BORDE); hueco.closePath();
bordeShape.holes.push(hueco);
mano.add(new THREE.Mesh(new THREE.ExtrudeGeometry(bordeShape, { depth: 0.0025, bevelEnabled: false }), matMano));

mano.rotation.x = -Math.PI / 2;
mano.position.set(MANO_X, PED_H + 0.0005, MANO_Z);
scene.add(mano);

const luzMano = new THREE.PointLight(0xb066ff, 0.25, 0.6, 2);
luzMano.position.set(MANO_X, PED_H + 0.06, MANO_Z - 0.08);
scene.add(luzMano);

// ==========================================
// 7b. IMPRESORA TÉRMICA 58 mm (papel en blanco liso y fijo)
// ==========================================
const impresora = new THREE.Group();
const IW = 0.085, IH = 0.038, ID = 0.105;
const matImpNegro = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.48, metalness: 0.2 });
const matImpTapa = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.2, metalness: 0.35, transparent: true, opacity: 0.9 });
const matPanel = new THREE.MeshStandardMaterial({ color: 0x07070a, roughness: 0.15, metalness: 0.4 });

caja(IW, IH, ID, 0, IH / 2, 0, matImpNegro, impresora);
caja(IW + 0.001, 0.008, 0.055, 0, IH + 0.004, -0.02, matImpTapa, impresora);
caja(0.07, 0.0015, 0.034, 0, IH + 0.0008, 0.032, matPanel, impresora);

const matBtnAnillo = new THREE.MeshStandardMaterial({ color: 0xcfcfd6, roughness: 0.3, metalness: 0.8 });
const matBtnFeed = new THREE.MeshStandardMaterial({ color: 0x0b2a14, emissive: 0x00ff66, emissiveIntensity: 0.15 });
[[-0.016, 0.026], [0.016, 0.04]].forEach(([bx, bz], i) => {
  const anilloB = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0013, 8, 24), matBtnAnillo);
  anilloB.rotation.x = Math.PI / 2;
  anilloB.position.set(bx, IH + 0.0022, bz);
  impresora.add(anilloB);
  const boton = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.002, 20), i === 1 ? matBtnFeed : matPanel);
  boton.position.set(bx, IH + 0.0022, bz);
  impresora.add(boton);
});
const ledImpMat = new THREE.MeshBasicMaterial({ color: 0x00ff66 });
const ledImp = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 8, 8), ledImpMat);
ledImp.position.set(-0.03, IH + 0.002, 0.018);
impresora.add(ledImp);

const PAPEL_W = 0.058, R_PAPEL = 0.05, TRAMO = 0.03;
const slotZ = -0.004;
const matPapel = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.9, side: THREE.DoubleSide });

const tramo = new THREE.Mesh(new THREE.PlaneGeometry(PAPEL_W, TRAMO), matPapel);
tramo.position.set(0, IH + 0.01 + TRAMO / 2, slotZ);
tramo.castShadow = true;
impresora.add(tramo);

const arcoGeo = new THREE.CylinderGeometry(R_PAPEL, R_PAPEL, PAPEL_W, 32, 1, true, 0, 2.0);
arcoGeo.rotateZ(Math.PI / 2);
const arco = new THREE.Mesh(arcoGeo, matPapel);
arco.position.set(0, IH + 0.01 + TRAMO, slotZ - R_PAPEL);
arco.castShadow = true;
impresora.add(arco);

impresora.position.set(IMP_X, PED_H, IMP_Z);
impresora.rotation.y = 0.15;
scene.add(impresora);

// ==========================================
// 8. PROYECTOR RGB SOBRE EL BUSTO (UNA SOLA LUZ)
// ==========================================
function crearProyector(x, y, z, tx, ty, tz, colorHex, intensidad = 3.2) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.12, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x1e1e24, roughness: 0.3 })
  ));
  const lenMat = new THREE.MeshBasicMaterial({ color: colorHex });
  const len = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 16), lenMat);
  len.rotation.x = Math.PI / 2;
  len.position.z = 0.13;
  g.add(len);

  const ang = Math.PI / 5.5;
  const spot = new THREE.SpotLight(colorHex, intensidad, 12, ang, 0.85, 1);
  spot.castShadow = true;
  spot.shadow.bias = -0.0005;
  const target = new THREE.Object3D();
  target.position.set(tx, ty, tz);
  scene.add(target);
  spot.target = target;
  g.add(spot);

  const dist = new THREE.Vector3(x, y, z).distanceTo(target.position);
  const largo = dist * 0.85;
  const coneGeo = new THREE.ConeGeometry(largo * Math.tan(ang), largo, 32, 1, true);
  coneGeo.translate(0, -largo / 2, 0);
  coneGeo.rotateX(-Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: colorHex, transparent: true, opacity: 0.022, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const coneMesh = new THREE.Mesh(coneGeo, coneMat);
  g.add(coneMesh);

  g.position.set(x, y, z);
  g.lookAt(tx, ty, tz);
  scene.add(g);

  const color = new THREE.Color(colorHex);
  const api = { spotLight: spot, coneMesh };
  Object.defineProperty(api, 'color', {
    value: {
      setHSL(h, sat, l) {
        color.setHSL(h, sat, l);
        spot.color.copy(color);
        coneMat.color.copy(color);
        lenMat.color.copy(color);
      }
    }
  });
  return api;
}

const RGB_VELOCIDAD = 0.12;   // vueltas al espectro por segundo
const PROY = new THREE.Vector3(0, 1.95, -1.55);
proyector = crearProyector(PROY.x, PROY.y, PROY.z, 0, PED_H + 0.22, BUSTO_Z, 0xff0055, 3.2);

const largoTirante = SALA.alto - (PROY.y + 0.06);
const tirante = new THREE.Mesh(
  new THREE.CylinderGeometry(0.012, 0.012, largoTirante, 10),
  new THREE.MeshStandardMaterial({ color: 0x44444c })
);
tirante.position.set(PROY.x, PROY.y + 0.06 + largoTirante / 2, PROY.z);
scene.add(tirante);

// ==========================================
// 8b. PAREDES Y ESTELA PRISMÁTICA
// ==========================================
const wallMat = new THREE.MeshStandardMaterial({ color: 0x17121f, roughness: 0.88 });
const SALA_W = SALA.x1 - SALA.x0, SALA_D = SALA.z1 - SALA.z0;
const SALA_CX = (SALA.x0 + SALA.x1) / 2, SALA_CZ = (SALA.z0 + SALA.z1) / 2;
function muro(w, h, x, y, z, rx, ry) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0);
  m.receiveShadow = true;
  scene.add(m);
}
muro(SALA_W, SALA.alto, SALA_CX, SALA.alto / 2, SALA.z0, 0, 0);
muro(SALA_W, SALA.alto, SALA_CX, SALA.alto / 2, SALA.z1, 0, Math.PI);
muro(SALA_D, SALA.alto, SALA.x0, SALA.alto / 2, SALA_CZ, 0, Math.PI / 2);
muro(SALA_D, SALA.alto, SALA.x1, SALA.alto / 2, SALA_CZ, 0, -Math.PI / 2);
muro(SALA_W, SALA_D, SALA_CX, SALA.alto, SALA_CZ, Math.PI / 2, 0);

// ==========================================
// 9. COTAS
// ==========================================
const cotasGroup = new THREE.Group();
cotasGroup.visible = false;

function crearTextoEtiqueta(texto) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = 256; canvas.height = 64;
  ctx.fillStyle = 'rgba(10, 5, 20, 0.85)';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#00ffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 256, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'Bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(texto, 128, 32);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false }));
  sprite.scale.set(0.5, 0.125, 1);
  return sprite;
}

function crearLineaCota(p1, p2, texto) {
  const group = new THREE.Group();
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([p1, p2]),
    new THREE.LineDashedMaterial({ color: 0x00ffff, dashSize: 0.03, gapSize: 0.015, depthTest: false })
  );
  line.computeLineDistances();
  group.add(line);
  const etiqueta = crearTextoEtiqueta(texto);
  etiqueta.position.copy(new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5));
  group.add(etiqueta);
  return group;
}

const f = (n) => n.toFixed(2).replace('.', ',');
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const hx = PED_W / 2 + 0.12, hz = PED_D / 2 + 0.12;
cotasGroup.add(crearLineaCota(V(hx, 0, hz), V(hx, PED_H, hz), `Alto pedestal: ${f(PED_H)} m`));
cotasGroup.add(crearLineaCota(V(-PED_W / 2, 0.01, hz), V(PED_W / 2, 0.01, hz), `Ancho: ${f(PED_W)} m`));
cotasGroup.add(crearLineaCota(V(-AB_W / 2, AB_Y0 + AB_H / 2, zFrente + 0.02), V(AB_W / 2, AB_Y0 + AB_H / 2, zFrente + 0.02), `Abertura: ${f(AB_W)} m`));
cotasGroup.add(crearLineaCota(V(-hx, PED_H, BUSTO_Z), V(-hx, PED_H + 0.51, BUSTO_Z), `Busto: 0,51 m`));
cotasGroup.add(crearLineaCota(V(MANO_X + 0.09, PED_H + 0.01, MANO_Z), V(MANO_X + 0.09, PED_H + 0.01, MANO_Z - 0.17), `Mano térmica: 0,17 m`));
cotasGroup.add(crearLineaCota(V(IMP_X - 0.05, PED_H + 0.01, IMP_Z + 0.08), V(IMP_X + 0.05, PED_H + 0.01, IMP_Z + 0.08), `Impresora: 0,09 m`));
scene.add(cotasGroup);

// ==========================================
// 10. BOTONES, SIMULACIÓN DE FOTO Y LOOP PRINCIPAL
// ==========================================
const toggleBtn = document.getElementById('toggleCotasBtn');
if (toggleBtn) {
  toggleBtn.addEventListener('click', () => {
    cotasGroup.visible = !cotasGroup.visible;
    toggleBtn.style.background = cotasGroup.visible ? '#00aaaa' : '#6e5288';
  });
}

const toggleFovBtn = document.getElementById('toggleFovBtn');
if (toggleFovBtn) {
  toggleFovBtn.addEventListener('click', () => {
    fovMesh.visible = !fovMesh.visible;
    toggleFovBtn.style.background = fovMesh.visible ? '#00aaaa' : '#6e5288';
  });
}

function mostrarAvisoCaptura(contador) {
  let toast = document.getElementById('toastCapturaFoto');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toastCapturaFoto';
    Object.assign(toast.style, {
      position: 'fixed',
      bottom: '20px',
      right: '20px',
      padding: '10px 16px',
      background: 'rgba(18, 10, 32, 0.92)',
      color: '#ffffff',
      border: '1px solid #00ffff',
      borderRadius: '8px',
      fontFamily: 'sans-serif',
      fontSize: '13px',
      zIndex: '9999',
      opacity: '0',
      transition: 'opacity 0.2s ease',
      pointerEvents: 'none'
    });
    document.body.appendChild(toast);
  }
  
}

let flashTimer = 0;
let contadorFotos = 0;

function simularCapturaFoto() {
  contadorFotos++;
  flashTimer = 1.0;

  // Destello del LED de la cámara y la impresora (papel fijo, sin animación)
  ledMat.color.setHex(0xffffff);
  ledImpMat.color.setHex(0xffaa00);
  matBtnFeed.emissiveIntensity = 1.2;

  mostrarAvisoCaptura(contadorFotos);

  setTimeout(() => {
    ledMat.color.setHex(0x00ff66);
    ledImpMat.color.setHex(0x00ff66);
    matBtnFeed.emissiveIntensity = 0.15;
  }, 350);
}

const fotoBtn =
  document.getElementById('simularFotoBtn') ||
  document.getElementById('capturaBtn') ||
  document.getElementById('fotoBtn') ||
  Array.from(document.querySelectorAll('button')).find((b) =>
    /captura|foto/i.test(b.textContent || '')
  );

if (fotoBtn) {
  fotoBtn.addEventListener('click', simularCapturaFoto);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function animar() {
  requestAnimationFrame(animar);
  const dt = clock.getDelta();
  const t = clock.getElapsedTime();

  // Ciclo RGB continuo para la luz trasera
  const hue = (t * RGB_VELOCIDAD) % 1;
  if (proyector) proyector.color.setHSL(hue, 1.0, 0.55);

  // Decaimiento suave del flash interior al sacar foto
  if (flashTimer > 0) {
    flashTimer = Math.max(0, flashTimer - dt * 3.5);
    luzInterior.intensity = LUZ_INT_BASE + flashTimer * 4.5;
  } else {
    luzInterior.intensity = LUZ_INT_BASE;
  }

  controls.update();
  renderer.render(scene, camera);
}
animar();
