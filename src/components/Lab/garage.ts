/* The workshop, its display bays, and the camera framing for each exhibit. */
import * as THREE from "three";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { foamMaterials, foamSurface } from "./foam";
import { buildPrinter } from "./printer";
import { workshopFinishes } from "./surfaces";

export type GarageData = {
  papers: { journal: string; title: string; authors: string; status: string }[];
  badges: { place: string; event: string; year?: string; note?: string }[];
  /** a tall capture of the tool's page, for the wall screen */
  screen: string;
  work: { src: string; title: string }[];
  photos: string[];
  logos: string[];
  talks: { date: string; title: string }[];
  font: string;
};
type V3 = [number, number, number];
type GarageStop = { wide: [V3, V3]; tall: [V3, V3] };
export type Garage = {
  stops: GarageStop[];
  workbench: GarageStop;
  entrance: GarageStop;
  cameraBounds: THREE.Box3;
  /** `time` in seconds. `hush` (0-1) dims the backdrop during close-ups. */
  update: (time: number, hush?: number) => void;
};

export const WALL = -3.2;
const PANEL_TOP = 2.4;     // the black panels stop here; painted wall above
const CEILING = 3;
const ACCENT = 0x4b9cd3;

function wrap(c: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, lineHeight: number, maxLines = 9) {
  const words = text.split(" ");
  let line = "", n = 0;
  for (let i = 0; i < words.length; i++) {
    const next = line ? line + " " + words[i] : words[i];
    if (c.measureText(next).width > width && line) {
      if (++n === maxLines) { c.fillText(line.replace(/.{2}$/, "…"), x, y); return y + lineHeight; }
      c.fillText(line, x, y); y += lineHeight; line = words[i];
    } else line = next;
  }
  if (line) { c.fillText(line, x, y); y += lineHeight; }
  return y;
}
function drawn(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  draw(cv.getContext("2d")!);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
/* show the middle of a picture, cropped to fill a frame of the given shape */
function cover(tex: THREE.Texture, shape: number) {
  const img = tex.image as { width: number; height: number }, a = img.width / img.height;
  if (a > shape) { tex.repeat.set(shape / a, 1); tex.offset.set((1 - shape / a) / 2, 0); }
  else { tex.repeat.set(1, a / shape); tex.offset.set(0, (1 - a / shape) / 2); }
}

export function buildGarage(scene: THREE.Scene, loader: GLTFLoader, data: GarageData): Garage {
  const room = new THREE.Group();
  scene.add(room);
  const textures = new THREE.TextureLoader();
  const image = (src: string, done?: (t: THREE.Texture) => void) => textures.load(src, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; done?.(t); refresh(); });

  /* Keep the base colors for materials that fade into the backdrop during close-ups. */
  const tones: { m: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial; base: number }[] = [];
  const lit = (p: THREE.MeshStandardMaterialParameters) => { const m = new THREE.MeshStandardMaterial(p); tones.push({ m, base: m.color.getHex() }); return m; };
  const glow = (p: THREE.MeshBasicMaterialParameters = {}) => { const m = new THREE.MeshBasicMaterial({ toneMapped: false, ...p }); tones.push({ m, base: m.color.getHex() }); return m; };
  const rebase = (m: THREE.Material, hex: number) => { const t = tones.find((x) => x.m === m); if (t) t.base = hex; };

  const add = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, parent: THREE.Object3D = room) => { o.position.set(x, y, z); parent.add(o); return o; };
  const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, parent: THREE.Object3D = room, radius = 0) => {
    const geometry = radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new THREE.BoxGeometry(w, h, d);
    const mesh = add(new THREE.Mesh(geometry, m), x, y, z, parent);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  const sheet = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = room) => add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), m), x, y, z, parent);
  const rod = (r: number, len: number, m: THREE.Material, x: number, y: number, z: number, axis: "x" | "y" | "z" = "y", parent: THREE.Object3D = room) => {
    const mesh = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), m), x, y, z, parent);
    if (axis === "x") mesh.rotation.z = Math.PI / 2; else if (axis === "z") mesh.rotation.x = Math.PI / 2;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };

  /* ---------- the shell: floor, wall, ceiling ---------- */
  const finish = workshopFinishes();
  const foam = foamMaterials(finish.rubber);
  const foamDepth = 0.048;
  const WIDE = 13.2, MID = -0.45, DEEP = 16;
  const leftX = MID - WIDE / 2, rightX = MID + WIDE / 2, entranceZ = WALL + DEEP;
  // The research and event displays wrap around the corner beside the project screens.
  const sideStart = 4.65;
  const sideWall = add(new THREE.Group(), rightX + WALL, 0, WALL - sideStart);
  sideWall.rotation.y = -Math.PI / 2;
  const utilityWall = add(new THREE.Group(), leftX - WALL, 0, entranceZ);
  utilityWall.rotation.y = Math.PI / 2;
  const entranceWall = add(new THREE.Group(), 2 * MID, 0, entranceZ + WALL);
  entranceWall.rotation.y = Math.PI;

  const paint = new THREE.MeshStandardMaterial({ ...finish.paint, map: finish.paint.bumpMap, color: 0xa5adb5, roughness: 1 });
  const upperHeight = CEILING - PANEL_TOP;
  const trim = new THREE.MeshStandardMaterial({ ...finish.rubber, color: 0x17191b, roughness: 0.83 });
  const paintedSheet = (w: number, h: number, x: number, y: number, z: number, parent: THREE.Object3D) => {
    const mesh = sheet(w, h, paint, x, y, z, parent);
    const uv = mesh.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
    mesh.receiveShadow = true;
    return mesh;
  };
  const cladWall = (span: number, center: number, wall: THREE.Object3D) => {
    add(foamSurface(span, PANEL_TOP, foamDepth, foam), center, PANEL_TOP / 2, WALL, wall);
    paintedSheet(span + 2 * foamDepth, upperHeight, center, PANEL_TOP + upperHeight / 2, WALL - foamDepth, wall);
    box(span, 0.022, 0.015, trim, center, PANEL_TOP - 0.003, WALL - foamDepth, wall);
    box(span, 0.09, 0.016, trim, center, 0.045, WALL + 0.008, wall);
  };
  cladWall(WIDE, MID, room);
  cladWall(DEEP, sideStart + DEEP / 2, sideWall);
  cladWall(DEEP, DEEP / 2, utilityWall);
  cladWall(WIDE, MID, entranceWall);
  const cameraBounds = new THREE.Box3(
    new THREE.Vector3(leftX + 0.12, 0.12, WALL + 0.12),
    new THREE.Vector3(rightX - 0.12, CEILING - 0.12, entranceZ - 0.12),
  );
  const floorFace = foam[0].clone();
  floorFace.color.setHex(0x24292c);
  const floor = add(foamSurface(WIDE, DEEP, 0.017, [floorFace, foam[1]]), MID, 0, WALL + DEEP / 2);
  floor.rotation.x = -Math.PI / 2;
  const ceiling = paintedSheet(WIDE + 2 * foamDepth, DEEP + 2 * foamDepth, MID, CEILING, WALL + DEEP / 2, room);
  ceiling.rotation.x = Math.PI / 2;
  // the lights: LED tubes laid out as a honeycomb, as on the real ceiling
  const tube = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const halo = new THREE.MeshBasicMaterial({ color: 0xbfd6ee, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const bloom = new THREE.MeshBasicMaterial({ color: 0xdfeeff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  {
    const S = 0.62, edges = new Map<string, [number, number, number, number]>();
    for (let row = 0; row < 3; row++)
      for (let col = -5; col <= 4; col++) {
        const cx = col * S * Math.sqrt(3) + (row % 2 ? (S * Math.sqrt(3)) / 2 : 0), cz = WALL + 1.05 + row * S * 1.5;
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k + Math.PI / 6, b = a + Math.PI / 3;
          const x1 = cx + S * Math.cos(a), z1 = cz + S * Math.sin(a), x2 = cx + S * Math.cos(b), z2 = cz + S * Math.sin(b);
          edges.set(`${Math.round((x1 + x2) * 50)},${Math.round((z1 + z2) * 50)}`, [x1, z1, x2, z2]);
        }
      }
    const tubes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.016, 0.026), tube, edges.size);
    const housings = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.012, 0.036), trim, edges.size);
    // the glow: a soft band lying on the ceiling along each tube (its light on the paint), and a
    // narrower one hanging just under it (the bloom you see round a bright tube)
    const soft = drawn(8, 64, (c) => { const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, "#000"); g.addColorStop(0.5, "#fff"); g.addColorStop(1, "#000"); c.fillStyle = g; c.fillRect(0, 0, 8, 64); });
    const band = new THREE.PlaneGeometry(1, 1);
    band.rotateX(Math.PI / 2); // facing down
    const pools = new THREE.InstancedMesh(band, halo, edges.size), blooms = new THREE.InstancedMesh(band, bloom, edges.size);
    halo.alphaMap = bloom.alphaMap = soft;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    let i = 0;
    edges.forEach(([x1, z1, x2, z2]) => {
      const len = Math.hypot(x2 - x1, z2 - z1), mid = new THREE.Vector3((x1 + x2) / 2, CEILING - 0.02, (z1 + z2) / 2);
      q.setFromAxisAngle(up, -Math.atan2(z2 - z1, x2 - x1));
      tubes.setMatrixAt(i, m4.compose(mid, q, new THREE.Vector3(len, 1, 1)));
      housings.setMatrixAt(i, m4.compose(mid.clone().setY(CEILING - 0.007), q, new THREE.Vector3(len, 1, 1)));
      pools.setMatrixAt(i, m4.compose(mid.clone().setY(CEILING - 0.004), q, new THREE.Vector3(len + 0.3, 1, 0.62)));
      blooms.setMatrixAt(i, m4.compose(mid.clone().setY(CEILING - 0.036), q, new THREE.Vector3(len + 0.05, 1, 0.14)));
      i++;
    });
    room.add(pools, housings, tubes, blooms);
  }

  /* ---------- shared materials ---------- */
  const steel = lit({ ...finish.powderCoat, color: 0x24282b, roughness: 0.64, metalness: 0.45 });
  const alu = lit({ ...finish.aluminum, color: 0xb9bfc6, roughness: 0.49, metalness: 0.85 });
  const pine = lit({ color: 0xe6d2b0, roughness: 0.75 });
  const frameMat = lit({ ...finish.powderCoat, color: 0x24272b, roughness: 0.56, metalness: 0.48 });
  const paper = lit({ ...finish.paper, color: 0xf6f5f1, roughness: 0.95 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false });
  const shade = new THREE.MeshBasicMaterial({
    color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false,
    map: drawn(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 26, 64, 64, 64); g.addColorStop(0, "#fff"); g.addColorStop(1, "#000"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }),
  });
  shade.alphaMap = shade.map; shade.map = null;
  const shadow = (w: number, h: number, x: number, y: number, parent = sideWall) => { const m = sheet(w * 1.5, h * 1.5, shade, x + 0.012, y - 0.03, WALL + 0.004, parent); m.renderOrder = -1; return m; };
  /* where something stands on the floor */
  const ground = (w: number, d: number, x: number, z: number, strength = 0.7, parent: THREE.Object3D = room) => {
    const m = sheet(w * 1.35, d * 1.6, shade.clone(), x, 0.004, z, parent);
    (m.material as THREE.MeshBasicMaterial).opacity = strength;
    m.rotation.x = -Math.PI / 2;
    return m;
  };

  /* ---------- utility storage and the personnel door ---------- */
  const cabinetPaint = lit({ ...finish.powderCoat, map: finish.powderCoat.bumpMap, color: 0x46535a, roughness: 0.72, metalness: 0.35 });
  const doorPaint = lit({ ...finish.paint, color: 0x4a565f, roughness: 0.77 });
  const galvanized = lit({ ...finish.galvanized, map: finish.galvanized.bumpMap, color: 0x808e98, roughness: 0.57, metalness: 0.55 });
  const glazing = glow({ map: drawn(128, 64, (c) => {
    const frost = c.createLinearGradient(20, 0, 42, 64);
    frost.addColorStop(0, "#c8dbe5"); frost.addColorStop(0.26, "#a5bfcd"); frost.addColorStop(1, "#708893");
    c.fillStyle = frost; c.fillRect(0, 0, 128, 64);
  }) });
  const serviceDoor = add(new THREE.Group(), 0.84, 0, WALL + 0.045, utilityWall);
  box(0.92, 2.12, 0.07, steel, 0, 1.06, 0, serviceDoor);
  box(0.81, 2.04, 0.05, doorPaint, 0, 1.045, 0.034, serviceDoor);
  box(0.77, 0.16, 0.005, alu, 0, 0.13, 0.062, serviceDoor);
  box(0.43, 0.31, 0.015, frameMat, 0, 1.62, 0.063, serviceDoor);
  box(0.36, 0.24, 0.008, glazing, 0, 1.62, 0.076, serviceDoor);
  box(0.032, 0.1, 0.015, alu, 0.34, 0.99, 0.066, serviceDoor);
  rod(0.009, 0.105, alu, 0.297, 1.006, 0.096, "x", serviceDoor);

  const shelf = add(new THREE.Group(), 2.73, 0, WALL + 0.26, utilityWall);
  ground(1.98, 0.48, 2.73, WALL + 0.26, 0.65, utilityWall);
  for (const x of [-0.94, 0.94]) {
    for (const z of [-0.205, 0.205]) box(0.044, 2.06, 0.044, cabinetPaint, x, 1.03, z, shelf);
  }
  for (const y of [0.32, 0.89, 1.45, 2.02]) {
    box(1.92, 0.04, 0.46, pine, 0, y, 0, shelf);
    box(1.95, 0.047, 0.035, cabinetPaint, 0, y - 0.019, 0.222, shelf);
  }
  const bins = [0x344f63, 0x637580, 0x2e4146].map((color) => lit({ ...finish.plastic, color, roughness: 0.79 }));
  for (const [row, y] of [0.34, 0.91, 1.47].entries()) {
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.56;
      const bin = bins[(row + i) % bins.length];
      box(0.48, 0.24, 0.35, bin, x, y + 0.12, 0.01, shelf, 0.015);
      box(0.5, 0.028, 0.37, bin, x, y + 0.247, 0.01, shelf, 0.008);
      box(0.16, 0.035, 0.006, frameMat, x, y + 0.17, 0.187, shelf);
      box(0.096, 0.028, 0.003, alu, x, y + 0.075, 0.187, shelf);
    }
  }

  const lockup = add(new THREE.Group(), 10.03, 0, WALL + 0.035, utilityWall);
  shadow(1.91, 0.59, 10.03, 1.88, utilityWall);
  box(1.91, 0.59, 0.31, cabinetPaint, 0, 1.88, 0.154, lockup);
  for (const x of [-0.645, 0, 0.645]) {
    box(0.613, 0.534, 0.039, doorPaint, x, 1.88, 0.315, lockup);
    box(0.18, 0.078, 0.004, galvanized, x, 2.026, 0.337, lockup);
    for (const y of [2.006, 2.026, 2.046]) box(0.139, 0.006, 0.003, trim, x, y, 0.34, lockup);
    box(0.019, 0.12, 0.026, alu, x + 0.249, 1.885, 0.344, lockup);
  }
  box(1.5, 0.017, 0.046, glow({ color: 0xc2d6e1 }), 0, 1.576, 0.215, lockup);

  const cart = add(new THREE.Group(), 9.92, 0, WALL + 0.51, utilityWall);
  ground(1.05, 0.52, 9.92, WALL + 0.51, 0.62, utilityWall);
  box(1.02, 0.034, 0.49, cabinetPaint, 0, 0.25, 0, cart);
  box(1.04, 0.05, 0.51, pine, 0, 0.862, 0, cart);
  for (const x of [-0.46, 0.46]) {
    for (const z of [-0.193, 0.193]) {
      box(0.039, 0.71, 0.039, cabinetPaint, x, 0.478, z, cart);
      rod(0.057, 0.039, trim, x, 0.066, z, "x", cart);
    }
  }
  box(0.53, 0.19, 0.31, bins[0], 0.13, 0.36, 0.02, cart);
  box(0.56, 0.025, 0.33, bins[0], 0.13, 0.456, 0.02, cart);
  const toolCase = lit({ ...finish.plastic, color: 0x9f6137, roughness: 0.72 });
  box(0.34, 0.12, 0.24, toolCase, -0.23, 0.949, 0.025, cart, 0.012);
  box(0.34, 0.008, 0.007, trim, -0.23, 0.967, 0.148, cart);
  for (const x of [-0.336, -0.124]) box(0.023, 0.038, 0.012, alu, x, 0.967, 0.157, cart);
  box(0.15, 0.03, 0.021, trim, -0.23, 0.941, 0.155, cart);

  const utilities = add(new THREE.Group(), 11.4, 0, WALL + 0.048, utilityWall);
  shadow(0.34, 0.52, 11.4, 1.64, utilityWall);
  box(0.34, 0.52, 0.075, galvanized, 0, 1.64, 0, utilities);
  box(0.27, 0.36, 0.01, cabinetPaint, 0, 1.63, 0.041, utilities);
  box(0.075, 0.012, 0.009, alu, 0.073, 1.67, 0.05, utilities);
  rod(0.009, 0.89, alu, 0.015, 2.33, 0, "y", utilities);
  box(0.078, 0.12, 0.046, alu, 0.1, 0.44, 0, utilities);
  for (const y of [0.411, 0.469]) box(0.033, 0.039, 0.007, trim, 0.1, y, 0.025, utilities);

  const cable = lit({ ...finish.rubber, color: 0xb46d37, roughness: 0.79 });
  box(0.035, 0.09, 0.11, steel, 0.67, 1.53, 0.04, utilities);
  for (let turn = 0; turn < 3; turn++) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.151 + turn * 0.011, 0.009, 8, 36), cable);
    add(loop, 0.67, 1.36, 0.059 + turn * 0.014, utilities);
    loop.castShadow = loop.receiveShadow = true;
  }
  box(0.15, 0.035, 0.038, trim, 0.81, 1.27, 0.083, utilities);

  /* ---------- sectional garage door and opener ---------- */
  const overhead = add(new THREE.Group(), 2.82, 0, WALL + 0.028, entranceWall);
  const doorWidth = 3.72, sectionHeight = 0.484, doorHeight = 5 * sectionHeight;
  box(doorWidth + 0.19, doorHeight + 0.1, 0.05, frameMat, 0, doorHeight / 2, 0, overhead);
  for (let section = 0; section < 5; section++) {
    const y = sectionHeight * (section + 0.5);
    box(doorWidth, sectionHeight - 0.013, 0.047, doorPaint, 0, y, 0.039, overhead, 0.007);
    box(doorWidth - 0.08, 0.027, 0.02, galvanized, 0, y - 0.172, 0.071, overhead);
    if (section > 0) {
      for (const x of [-1.77, 0, 1.77]) {
        const seam = section * sectionHeight;
        box(0.062, 0.085, 0.011, galvanized, x, seam, 0.069, overhead, 0.003);
        rod(0.008, 0.063, alu, x, seam, 0.076, "x", overhead);
      }
    }
    if (section === 4) {
      for (const x of [-1.28, -0.43, 0.43, 1.28]) {
        box(0.69, 0.23, 0.023, frameMat, x, y + 0.027, 0.075, overhead);
        box(0.62, 0.164, 0.01, glazing, x, y + 0.027, 0.092, overhead);
        box(0.014, 0.164, 0.009, galvanized, x, y + 0.027, 0.099, overhead);
      }
    }
  }
  for (const x of [-1.93, 1.93]) {
    box(0.055, doorHeight + 0.19, 0.075, galvanized, x, doorHeight / 2 + 0.095, 0.107, overhead);
    box(0.055, 0.055, 1.28, galvanized, x, doorHeight + 0.18, 0.725, overhead);
    box(0.042, 0.29, 0.042, steel, x, 2.85, 1.3, overhead);
  }
  box(3.8, 0.054, 0.075, galvanized, 0, doorHeight + 0.125, 0.105, overhead);
  box(0.035, 0.035, 1.19, galvanized, 0, 2.65, 0.69, overhead);
  box(0.31, 0.16, 0.22, cabinetPaint, 0, 2.715, 1.27, overhead);
  box(0.18, 0.012, 0.092, glow({ color: 0xb6bbc0 }), 0, 2.63, 1.27, overhead);
  box(0.22, 0.034, 0.031, steel, 0, 0.22, 0.086, overhead);

  /* the light a screen throws on the wall round it */
  const spill = (w: number, h: number, x: number, y: number, z: number, parent: THREE.Object3D = room) => {
    const m = glow({ color: 0x6fa9d8, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
    m.alphaMap = shade.alphaMap;
    return sheet(w * 1.9, h * 2.1, m, x, y, z, parent);
  };
  /* a picture in a slim black frame with a white mount, behind glass */
  const framed = (w: number, h: number, mount: number, picture: THREE.Material, x: number, y: number) => {
    shadow(w, h, x, y);
    const g = add(new THREE.Group(), x, y, WALL + 0.009, sideWall);
    const bar = 0.018, deep = 0.042;
    for (const [bw, bh, bx, by] of [[w + bar * 2, bar, 0, h / 2 + bar / 2], [w + bar * 2, bar, 0, -h / 2 - bar / 2], [bar, h, -w / 2 - bar / 2, 0], [bar, h, w / 2 + bar / 2, 0]])
      box(bw, bh, deep, frameMat, bx, by, deep / 2, g, 0.002).receiveShadow = false;
    box(w, h, 0.006, paper, 0, 0, 0.022, g).receiveShadow = false;
    sheet(w - mount * 2, h - mount * 2, picture, 0, 0, 0.0255, g);
    sheet(w, h, glass, 0, 0, 0.037, g);
    return g;
  };

  /* ---------- research: four papers, framed ---------- */
  const papersAt: V3 = [6.1, 1.64, WALL];
  data.papers.forEach((p, i) => {
    const tex = drawn(600, 800, (c) => {
      c.fillStyle = "#ffffff"; c.fillRect(0, 0, 600, 800);
      c.fillStyle = "#1b6aa0"; c.font = "italic 34px Georgia, serif"; c.fillText(p.journal, 44, 92);
      c.fillStyle = "#14181c"; c.font = "bold 50px Georgia, serif";
      const y = wrap(c, p.title, 44, 172, 512, 60, 7);
      c.fillStyle = "#4b525a"; c.font = `27px ${data.font}`;
      wrap(c, p.authors, 44, y + 16, 512, 36, 2);
      c.strokeStyle = "#1b6aa0"; c.lineWidth = 3; c.font = `700 22px ${data.font}`;
      const label = p.status.toUpperCase(), w = c.measureText(label).width + 34;
      c.strokeRect(44, 700, w, 48); c.fillStyle = "#1b6aa0"; c.fillText(label, 61, 732);
    });
    framed(0.47, 0.62, 0.032, lit({ ...finish.paper, map: tex, roughness: 0.94 }), papersAt[0] + (i - 1.5) * 0.59, papersAt[1]);
  });

  /* ---------- hackathons: a badge on a lanyard for each result ---------- */
  const awardsAt: V3 = [12.65, 1.62, WALL];
  {
    const railY = 2.04, z = WALL + 0.05;
    box(2.06, 0.03, 0.02, steel, awardsAt[0], railY, WALL + 0.012, sideWall);
    const strap = lit({ ...finish.weave, map: finish.weave.bumpMap, color: ACCENT, roughness: 0.85 });
    const sleeve = lit({ ...finish.plastic, color: 0x777f84, roughness: 0.45 });
    const ribbon = new THREE.Shape();
    ribbon.moveTo(0, 0);
    ribbon.bezierCurveTo(0.027, -0.1, 0.047, -0.29, 0, -0.442);
    ribbon.lineTo(0.012, -0.445);
    ribbon.bezierCurveTo(0.062, -0.29, 0.04, -0.1, 0.013, 0);
    ribbon.closePath();
    const ribbonGeometry = new THREE.ExtrudeGeometry(ribbon, { bevelEnabled: false, depth: 0.0025, curveSegments: 12 });
    const ribbonUV = ribbonGeometry.attributes.uv;
    for (let i = 0; i < ribbonUV.count; i++) ribbonUV.setXY(i, ribbonUV.getX(i) / 0.04, ribbonUV.getY(i) / 0.44);
    data.badges.forEach((b, i) => {
      const x = awardsAt[0] + (i - (data.badges.length - 1) / 2) * 0.335, first = b.place === "1st";
      rod(0.006, 0.07, alu, x, railY, z - 0.012, "z", sideWall);
      const hang = add(new THREE.Group(), x, railY, z, sideWall);
      hang.rotation.z = [0.02, -0.03, 0.012, -0.015, 0.03, -0.02][i % 6];
      // the lanyard: two straps coming together at the clip
      for (const s of [-1, 1]) {
        const st = add(new THREE.Mesh(ribbonGeometry, strap), 0, 0, -0.001, hang);
        st.scale.x = s;
        st.castShadow = st.receiveShadow = true;
      }
      box(0.022, 0.035, 0.006, alu, 0, -0.445, 0, hang);
      const card = drawn(480, 660, (c) => {
        c.fillStyle = "#ffffff"; c.fillRect(0, 0, 480, 660);
        const g = c.createLinearGradient(0, 0, 480, 190);
        g.addColorStop(0, first ? "#f3d36c" : "#e8ecef"); g.addColorStop(1, first ? "#c9962e" : "#aab3bb");
        c.fillStyle = g; c.fillRect(0, 0, 480, 196);
        c.fillStyle = first ? "#3f2c04" : "#262b30"; c.textAlign = "center";
        c.font = `700 112px ${data.font}`; c.fillText(b.place, 240, 142);
        c.fillStyle = "#14181c"; c.font = `600 40px ${data.font}`;
        const y = wrap(c, b.event, 240, 276, 420, 50, 5);
        c.fillStyle = "#5d646e"; c.font = `30px ${data.font}`;
        c.fillText([b.year, b.note].filter(Boolean).join(" · "), 240, Math.max(y + 22, 600));
        c.fillStyle = "#14181c"; c.fillRect(196, 16, 88, 14); // the slot the clip goes through
      });
      box(0.264, 0.358, 0.006, sleeve, 0, -0.635, 0.004, hang, 0.003);
      sheet(0.25, 0.344, lit({ ...finish.paper, map: card, roughness: 0.87 }), 0, -0.635, 0.0074, hang);
      sheet(0.25, 0.344, glass, 0, -0.635, 0.009, hang);
    });
  }

  /* ---------- the bench: timber frame, plywood top, pegboard above ---------- */
  const BENCH = { x: -2.35, w: 3.1, d: 0.72, h: 0.92 }, benchZ = WALL + BENCH.d / 2 + 0.03, topY = BENCH.h;
  const printer = buildPrinter(finish);
  const printerX = BENCH.x - 0.92;
  printer.group.rotation.y = 0.06;
  add(printer.group, printerX, topY, benchZ - 0.035, room);
  {
    const ply = textures.load("/images/lab-room/plywood_diffuse.jpg");
    ply.colorSpace = THREE.SRGBColorSpace; ply.wrapS = ply.wrapT = THREE.RepeatWrapping; ply.repeat.set(3, 0.75); ply.anisotropy = 8;
    const top = lit({ map: ply, bumpMap: ply, bumpScale: 0.0024, color: 0xffffff, roughness: 0.76 });
    const plyEdge = lit({ ...finish.plywoodEdge, map: finish.plywoodEdge.bumpMap, color: 0xd6ac7e, roughness: 0.81 });
    const grain = ply.clone(); grain.repeat.set(0.35, 1.6); grain.needsUpdate = true;
    pine.map = grain; pine.bumpMap = grain; pine.bumpScale = 0.0015; pine.needsUpdate = true;
    ground(BENCH.w, BENCH.d, BENCH.x, benchZ, 0.75);
    // a stool, pushed in at the left end
    {
      const st = add(new THREE.Group(), BENCH.x - 1.15, 0, benchZ + 0.62);
      ground(0.42, 0.42, BENCH.x - 1.15, benchZ + 0.62, 0.6);
      const seat = add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.165, 0.06, 40), lit({ ...finish.rubber, color: 0x15171a, roughness: 0.74 })), 0, 0.62, 0, st);
      seat.castShadow = true;
      rod(0.022, 0.5, alu, 0, 0.35, 0, "y", st);
      const foot = add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), alu), 0, 0.02, 0, st);
      foot.scale.y = 0.42; foot.castShadow = true;
    }
    box(BENCH.w, 0.045, BENCH.d, [plyEdge, plyEdge, top, top, plyEdge, plyEdge], BENCH.x, topY - 0.0225, benchZ, room, 0.004);
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) box(0.09, topY - 0.045, 0.09, pine, BENCH.x + sx * (BENCH.w / 2 - 0.1), (topY - 0.045) / 2, benchZ + sz * (BENCH.d / 2 - 0.08));
    for (const sz of [-1, 1]) { box(BENCH.w - 0.1, 0.09, 0.04, pine, BENCH.x, topY - 0.09, benchZ + sz * (BENCH.d / 2 - 0.045)); box(BENCH.w - 0.1, 0.09, 0.04, pine, BENCH.x, 0.26, benchZ + sz * (BENCH.d / 2 - 0.045)); }
    box(BENCH.w - 0.12, 0.022, BENCH.d - 0.12, pine, BENCH.x, 0.316, benchZ);
    // filament on the lower shelf
    const spoolRim = lit({ ...finish.plastic, color: 0x202327, roughness: 0.46 });
    [0x4b9cd3, 0xf2f3f1, 0x15171a, 0xf2a93b, 0x2f9e55, 0xc0392b, 0xf2f3f1, 0x4b9cd3, 0x6a3fa0].forEach((color, i) => {
      const x = BENCH.x - 1.28 + i * 0.105, spool = add(new THREE.Group(), x, 0.427, benchZ - 0.02);
      const core = add(new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.062, 40), lit({ ...finish.filament, color, roughness: 0.57 })), 0, 0, 0, spool);
      core.rotation.z = Math.PI / 2; core.castShadow = true;
      for (const s of [-1, 1]) { const f = add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.004, 40), spoolRim), s * 0.034, 0, 0, spool); f.rotation.z = Math.PI / 2; }
    });
    // A clean electronics surface, with a parts tray and fasteners within reach.
    const cuttingMat = lit({ ...finish.rubber, color: 0x254749, roughness: 0.93 });
    const tray = lit({ ...finish.plastic, color: 0x303944, roughness: 0.65 });
    const matX = BENCH.x + 0.26;
    box(0.69, 0.006, 0.43, cuttingMat, matX, topY + 0.003, benchZ + 0.1);
    const matGrid = drawn(640, 400, (c) => {
      c.strokeStyle = "rgba(210, 237, 232, .21)";
      c.lineWidth = 1;
      for (let x = 0; x <= 640; x += 20) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 400); c.stroke(); }
      for (let y = 0; y <= 400; y += 20) { c.beginPath(); c.moveTo(0, y); c.lineTo(640, y); c.stroke(); }
    });
    const grid = sheet(0.68, 0.42, new THREE.MeshBasicMaterial({ map: matGrid, transparent: true, depthWrite: false }), matX, topY + 0.0065, benchZ + 0.1);
    grid.rotation.x = -Math.PI / 2;
    const trayX = BENCH.x + 1.04;
    box(0.25, 0.012, 0.18, tray, trayX, topY + 0.006, benchZ + 0.11);
    for (const side of [-1, 1]) {
      box(0.25, 0.022, 0.012, tray, trayX, topY + 0.016, benchZ + 0.11 + side * 0.084);
      box(0.012, 0.022, 0.16, tray, trayX + side * 0.119, topY + 0.016, benchZ + 0.11);
    }
    for (let i = 0; i < 5; i++) {
      const screw = rod(0.007, 0.04, alu, trayX - 0.08 + i * 0.035, topY + 0.017, benchZ + 0.08, "z");
      screw.rotation.y = i * 0.12;
    }
    // The perforated face sits in front of a dark recess behind the hanging tools.
    const pegs = drawn(64, 64, (c) => {
      c.fillStyle = "#ffffff"; c.fillRect(0, 0, 64, 64);
      c.fillStyle = "#b0b0b0"; c.beginPath(); c.arc(32, 32, 9, 0, Math.PI * 2); c.fill();
      c.globalCompositeOperation = "destination-out";
      c.beginPath(); c.arc(32, 32, 6.5, 0, Math.PI * 2); c.fill();
    });
    pegs.wrapS = pegs.wrapT = THREE.RepeatWrapping; pegs.repeat.set(58, 32);
    box(1.46, 0.8, 0.01, trim, BENCH.x + 0.47, 1.65, WALL + 0.01);
    const board = lit({ ...finish.powderCoat, color: 0x303538, roughness: 0.68, metalness: 0.3, map: pegs, alphaTest: 0.5 });
    sheet(1.46, 0.8, board, BENCH.x + 0.47, 1.65, WALL + 0.029).receiveShadow = true;
    for (const offset of [-0.73, 0.73]) box(0.012, 0.814, 0.026, steel, BENCH.x + 0.47 + offset, 1.65, WALL + 0.017);
    for (const offset of [-0.401, 0.401]) box(1.46, 0.012, 0.026, steel, BENCH.x + 0.47, 1.65 + offset, WALL + 0.017);
  }
  /* Scanned models. `hang` stands a tool up against the pegboard whatever way round its file
     has it: longest side vertical, thinnest side toward the wall. */
  const load = (name: string, done: (o: THREE.Object3D, size: THREE.Vector3, centre: THREE.Vector3) => void) =>
    loader.load(`/models/garage/${name}/${name}.gltf`, (g) => {
      const o = g.scene;
      o.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      const b = new THREE.Box3().setFromObject(o);
      done(o, b.getSize(new THREE.Vector3()), b.getCenter(new THREE.Vector3()));
    });
  const hang = (name: string, x: number, y: number, roll = 0, flip = false) => load(name, (o, size, centre) => {
    const s = size.toArray(), order = [0, 1, 2].sort((p, r) => s[r] - s[p]); // longest, middle, thinnest
    const axis = (k: number) => new THREE.Vector3().setComponent(k, 1);
    const up = axis(order[0]).multiplyScalar(flip ? -1 : 1), out = axis(order[2]), across = new THREE.Vector3().crossVectors(up, out);
    const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, out)).invert();
    const pivot = add(new THREE.Group(), x, y, WALL + 0.03 + s[order[2]] / 2);
    pivot.rotation.z = roll;
    o.quaternion.copy(turn);
    o.position.copy(centre).applyQuaternion(turn).negate();
    pivot.add(o);
  });
  const stand = (name: string, x: number, y: number, z: number, turn = 0, done?: (o: THREE.Object3D) => void, parent: THREE.Object3D = room) => load(name, (o, size, centre) => {
    const pivot = add(new THREE.Group(), x, y, z, parent);
    pivot.rotation.y = turn;
    o.position.set(-centre.x, -(centre.y - size.y / 2), -centre.z);
    pivot.add(o);
    done?.(pivot);
  });
  hang("combination_wrench", BENCH.x - 0.1, 1.72);
  hang("ratchet_wrench", BENCH.x + 0.08, 1.76, 0, true);
  hang("pliers", BENCH.x + 0.26, 1.8, 0, true);
  hang("tongue_groove_pliers", BENCH.x + 0.44, 1.76, 0, true);
  hang("screwdrivers_02", BENCH.x + 0.68, 1.74);
  hang("measuring_tape_01", BENCH.x + 1, 1.84, 0.05);
  stand("Drill_01", BENCH.x + 0.91, topY, benchZ + 0.08, 0.5);
  stand("circuit_board", BENCH.x + 0.26, topY, benchZ + 0.05, -0.25, (p) => p.scale.setScalar(0.8));
  stand("desk_lamp_arm_01", BENCH.x - 0.42, topY, benchZ - 0.22, 2.3, (p) => p.scale.setScalar(0.52));

  /* ---------- the tool, on the wall screen over the bench ---------- */
  const screenAt: V3 = [1.98, 1.67, WALL];
  const screenMat = glow({ color: 0x15181c });
  {
    const W = 1.24, H = 0.7;
    spill(W, H, screenAt[0], screenAt[1], WALL + 0.006);
    box(W + 0.03, H + 0.03, 0.035, steel, screenAt[0], screenAt[1], WALL + 0.045, room, 0.005);
    sheet(W, H, screenMat, screenAt[0], screenAt[1], WALL + 0.064);
    sheet(W, H, glass, screenAt[0], screenAt[1], WALL + 0.066);
    image(data.screen, (t) => {
      const img = t.image as { width: number; height: number };
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.repeat.set(1, (img.width * (H / W)) / img.height); // one screen's worth of a long page
      t.offset.set(0, 1 - t.repeat.y);
      screenMat.map = t; screenMat.needsUpdate = true; rebase(screenMat, 0xffffff);
    });
  }

  /* ---------- selected work, on the standing display ---------- */
  const projectsAt: V3 = [3.78, 1.02, WALL + 0.42];
  const slideMat = glow({ color: 0x15181c }), slides: THREE.Texture[] = [], captions: THREE.Texture[] = [];
  const captionMat = glow({ transparent: true });
  {
    ground(0.7, 0.5, projectsAt[0], WALL + 0.44);
    const k = add(new THREE.Group(), projectsAt[0], 0, WALL + 0.42);
    k.rotation.y = -0.12;
    const white = lit({ ...finish.powderCoat, color: 0xeef1f3, roughness: 0.49 });
    box(0.66, 0.03, 0.42, white, 0, 0.015, 0, k, 0.007);
    box(0.62, 1.74, 0.07, white, 0, 0.9, 0, k, 0.009);
    box(0.56, 1.04, 0.008, lit({ ...finish.plastic, color: 0x06080a, roughness: 0.28 }), 0, 1.2, 0.038, k, 0.002);
    sheet(0.52, 0.78, slideMat, 0, 1.3, 0.045, k);
    sheet(0.52, 0.14, captionMat, 0, 0.82, 0.045, k);
    sheet(0.56, 1.04, glass, 0, 1.2, 0.048, k);
    data.work.forEach((w, i) => {
      image(w.src, (t) => { cover(t, 0.52 / 0.78); slides[i] = t; if (i === 0) { slideMat.map = t; slideMat.needsUpdate = true; rebase(slideMat, 0xffffff); } });
      captions[i] = drawn(520, 140, (c) => { c.clearRect(0, 0, 520, 140); c.fillStyle = "#ffffff"; c.font = `600 44px ${data.font}`; c.fillText(w.title, 6, 62); c.fillStyle = "#9aa3ad"; c.font = `28px ${data.font}`; c.fillText(`${i + 1} of ${data.work.length}`, 6, 112); });
    });
    captionMat.map = captions[0];
  }

  /* ---------- photos: a grid of framed prints ---------- */
  const photosAt: V3 = [15.1, 1.64, WALL];
  data.photos.slice(0, 8).forEach((src, i) => {
    const pic = lit({ ...finish.paper, color: 0x2a2e33, roughness: 0.69 });
    image(src, (t) => { cover(t, 1); pic.map = t; pic.needsUpdate = true; rebase(pic, 0xffffff); });
    framed(0.4, 0.4, 0.035, pic, photosAt[0] + ((i % 4) - 1.5) * 0.48, photosAt[1] + (i < 4 ? 0.24 : -0.24));
  });

  /* ---------- affiliations: stickers on the tool cabinet ---------- */
  const cabinetAt: V3 = [10.45, 0.98, WALL + 0.32];
  {
    ground(1.05, 0.56, cabinetAt[0], WALL + 0.32, 0.7, sideWall);
    const cab = add(new THREE.Group(), cabinetAt[0], 0, WALL + 0.3, sideWall);
    const body = lit({ ...finish.powderCoat, color: 0x202327, roughness: 0.56, metalness: 0.48 });
    box(1.0, 0.86, 0.5, body, 0, 0.5, 0, cab, 0.014);
    box(1.02, 0.03, 0.52, lit({ ...finish.rubber, color: 0x2a2d32, roughness: 0.75 }), 0, 0.945, 0, cab, 0.006);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(0.03, 0.05, steel, sx * 0.42, 0.035, sz * 0.18, "y", cab);
    const front = lit({ ...finish.powderCoat, color: 0x23272b, roughness: 0.54, metalness: 0.55 });
    [0.79, 0.57, 0.31].forEach((y, i) => {
      const h = i < 2 ? 0.2 : 0.3;
      box(0.96, h, 0.012, front, 0, y, 0.256, cab);
      box(0.96, 0.014, 0.022, alu, 0, y + h / 2 - 0.007, 0.266, cab); // a lip pull along the top edge
    });
    // one sticker a logo, two rows of four across the upper drawers
    data.logos.slice(0, 8).forEach((src, i) => {
      const m = lit({ ...finish.paper, color: 0x2a2e33, roughness: 0.56, transparent: true, depthWrite: false });
      const img = new Image();
      img.onload = () => {
        m.map = drawn(420, 250, (c) => {
          c.fillStyle = "#ffffff"; c.beginPath(); c.roundRect(0, 0, 420, 250, 26); c.fill();
          const s = Math.min(350 / img.width, 180 / img.height);
          c.drawImage(img, 210 - (img.width * s) / 2, 125 - (img.height * s) / 2, img.width * s, img.height * s);
        });
        m.needsUpdate = true; rebase(m, 0xffffff); refresh();
      };
      img.src = src;
      const st = sheet(0.2, 0.119, m, ((i % 4) - 1.5) * 0.228, i < 4 ? 0.775 : 0.56, 0.2635, cab);
      st.rotation.z = [0.03, -0.02, 0.015, -0.035, -0.02, 0.03, -0.012, 0.02][i];
    });
    stand("metal_tool_chest", cabinetAt[0], 0.96, WALL + 0.3, 0, undefined, sideWall);
  }

  /* ---------- presentations, pinned to the whiteboard ---------- */
  const talksAt: V3 = [8.65, 1.56, WALL];
  {
    const W = 1.66, H = 0.62, b = add(new THREE.Group(), talksAt[0], talksAt[1], WALL + 0.02, sideWall);
    shadow(W, H, talksAt[0], talksAt[1]);
    box(W + 0.05, H + 0.05, 0.02, alu, 0, 0, 0, b);
    sheet(W, H, lit({ ...finish.plastic, color: 0xf7f8f9, roughness: 0.27 }), 0, 0, 0.011, b);
    box(W * 0.6, 0.02, 0.06, alu, 0, -H / 2 - 0.02, 0.03, b);
    const magnet = lit({ ...finish.plastic, color: ACCENT, roughness: 0.49 });
    data.talks.slice(0, 3).forEach((t, i) => {
      const card = drawn(560, 400, (c) => {
        c.fillStyle = "#ffffff"; c.fillRect(0, 0, 560, 400);
        c.fillStyle = "#1b6aa0"; c.font = `600 28px ${data.font}`; c.fillText(t.date, 36, 64);
        c.fillStyle = "#14181c"; c.font = `600 40px ${data.font}`; wrap(c, t.title, 36, 132, 490, 50, 5);
      });
      const x = (i - 1) * 0.51, y = [0.0, -0.02, 0.01][i];
      const s = sheet(0.44, 0.314, lit({ ...finish.paper, map: card, roughness: 0.91 }), x, y, 0.017, b);
      s.rotation.x = -0.024;
      s.rotation.z = [-0.02, 0.012, 0.025][i];
      rod(0.016, 0.009, magnet, x, y + 0.13, 0.022, "z", b);
    });
  }

  // The camera stops follow the existing page order. Each shot is framed in wall-local coordinates.
  const exhibits = [
    { target: screenAt, width: 1.52, height: 0.92, parent: room },
    { target: projectsAt, width: 0.88, height: 1.95, parent: room },
    { target: papersAt, width: 2.42, height: 0.86, parent: sideWall },
    { target: awardsAt, width: 2.22, height: 1.1, parent: sideWall },
    { target: photosAt, width: 2.1, height: 1.12, parent: sideWall },
    { target: cabinetAt, width: 1.36, height: 1.4, parent: sideWall },
    { target: talksAt, width: 1.9, height: 0.85, parent: sideWall },
  ];
  const lamps = [{ target: [printerX, topY + 0.29, benchZ] as V3, parent: room }, ...exhibits].map(({ target, parent }) => {
    const lamp = new THREE.SpotLight(0xfff4e2, 4, 7, 0.5, 0.8, 1.1);
    lamp.position.set(target[0], CEILING - 0.1, WALL + 1.9);
    lamp.target.position.set(...target);
    parent.add(lamp, lamp.target);
    return lamp;
  });
  const stops: GarageStop[] = exhibits.map(({ target: [x, y, z], width, height, parent }) => {
    const distance = Math.max(2.3, (width + 0.25) / 0.655, (height + 0.55) / 0.65);
    const tallDistance = Math.max(width / 0.27, height / 0.22);
    const world = (point: V3): V3 => parent.localToWorld(new THREE.Vector3(...point)).toArray();
    return {
      wide: [world([x - 0.11 * distance, y - 0.02, z + distance]), world([x - 0.192 * distance, y, z])],
      tall: [world([x, y - 0.1, z + tallDistance]), world([x, y - 0.135 * tallDistance, z])],
    };
  });
  stops.push({ wide: [[-0.95, 2.0, 7.7], [0.85, 1.3, WALL]], tall: [[-0.3, 2.0, 12.5], [0.45, 0.25, WALL]] });
  const workbench: GarageStop = {
    wide: [[printerX + 0.29, 1.55, benchZ + 1.47], [printerX - 0.36, 1.28, benchZ + 0.09]],
    tall: [[printerX + 0.24, 1.66, benchZ + 2.55], [printerX + 0.05, 1.0, benchZ + 0.08]],
  };
  const entrance: GarageStop = {
    wide: [[-0.58, 1.92, 3.45], [-2.74, 1.38, 9.5]],
    tall: [[0.85, 2.02, -0.1], [-3.46, 0.27, 11.85]],
  };

  let lastTime = 0, lastHush = 0, slide = 0;
  function refresh() { update(lastTime, lastHush); }
  function update(time: number, hush = 0) {
    lastTime = time; lastHush = hush;
    const quiet = 1 - 0.93 * hush;
    for (const { m, base } of tones) m.color.setHex(base).multiplyScalar(quiet);
    for (const lamp of lamps) lamp.intensity = 4 * quiet;
    tube.color.setScalar(quiet);
    printer.update(time);
    halo.opacity = 0.08 * quiet;
    bloom.opacity = 0.25 * quiet;
    // the page on the screen scrolls slowly down and back while you are in front of it
    if (screenMat.map) { const t = screenMat.map, span = 1 - t.repeat.y; t.offset.y = span * (1 - 0.45 * (0.5 - 0.5 * Math.cos(time * 0.08))); }
    // the standing display moves on to the next project every few seconds
    const n = slides.length ? Math.floor(time / 4.5) % data.work.length : 0;
    if (n !== slide && slides[n]) { slide = n; slideMat.map = slides[n]; captionMat.map = captions[n]; slideMat.needsUpdate = captionMat.needsUpdate = true; }
  }
  refresh();

  return { stops, workbench, entrance, cameraBounds, update };
}
