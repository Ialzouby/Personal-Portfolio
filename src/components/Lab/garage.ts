/* The workshop, its display bays, and the camera framing for each exhibit. */
import * as THREE from "three";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { assemblyDoorOpen, FIRST_PRINT, type AssemblyArea } from "./assembly";
import { badgeSleeve, lanyardRibbon } from "./awardBadge";
import { foamMaterials, foamSurface } from "./foam";
import { buildOpenDuck } from "./openDuck";
import { perforatedPanel } from "./pegboard";
import { buildPrinter } from "./printer";
import type { ShelfProject } from "./projects";
import { buildProjectShelf, PROJECT_SHELF_HEIGHTS } from "./projectShelf";
import { buildBrowseExhibits } from "./browseExhibits";
import type { BrowseSection } from "./exhibitItems";
import { EXHIBIT_PAGES, exhibitPreview, GARAGE_STOP_ORDER, type ExhibitPage, type GarageStopId } from "./content";
import { workshopFinishes } from "./surfaces";

export type GarageData = {
  papers: { journal: string; title: string; authors: string; status: string }[];
  badges: { place: string; event: string; year?: string; note?: string }[];
  /** what plays on the wall TV: a silent looping clip, and a still of its first frame for until it loads */
  screen: { video: string; poster: string };
  projects: ShelfProject[];
  photos: string[];
  logos: string[];
  font: string;
};
type V3 = [number, number, number];
type GarageStop = { wide: [V3, V3]; tall: [V3, V3] };
type ExhibitScreen = {
  center: THREE.Vector3;
  normal: THREE.Vector3;
  width: number;
  height: number;
  corners: THREE.Vector3[];
};
export type Garage = {
  stops: GarageStop[];
  workbench: GarageStop;
  projectShelf: ReturnType<typeof buildProjectShelf>;
  exhibitScreens: Record<ExhibitPage, ExhibitScreen>;
  browseExhibits: ReturnType<typeof buildBrowseExhibits>;
  setBrowseLayout: (section: BrowseSection, layout: number) => void;
  showPageScreen: (page: ExhibitPage) => void;
  assemblyFlight: GarageStop;
  assemblyArea: AssemblyArea;
  duck: ReturnType<typeof buildOpenDuck>;
  entrance: GarageStop;
  cameraBounds: THREE.Box3;
  /** `time` in seconds. `hush` (0-1) dims the backdrop during close-ups. */
  update: (time: number, hush?: number, buildProgress?: number, camera?: THREE.Camera, still?: boolean) => void;
};

export const WALL = -3.2;
const PANEL_TOP = 2.4;     // the black panels stop here; painted wall above
const CEILING = 3;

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

export function buildGarage(scene: THREE.Scene, loader: GLTFLoader, data: GarageData, onDuckReady?: () => void): Garage {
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
  // boxes of one size share one geometry: the room repeats its rails, shelves and bins, and building
  // a rounded box is the slowest part of putting the room up
  const boxes = new Map<string, THREE.BufferGeometry>();
  const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, parent: THREE.Object3D = room, radius = 0) => {
    const size = `${w} ${h} ${d} ${radius}`;
    let geometry = boxes.get(size);
    if (!geometry) boxes.set(size, geometry = radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new THREE.BoxGeometry(w, h, d));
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
  // The research and event displays wrap around the corner beside the TV.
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
  const duck = buildOpenDuck(loader, onDuckReady);
  room.add(duck.group);
  ground(0.22, 0.24, 0, 0, 0.46, duck.group);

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

  const shelfX = 13.75, shelfZ = WALL + 0.294;
  const shelf = add(new THREE.Group(), shelfX, 0, shelfZ, utilityWall);
  const projectsAt: V3 = [shelfX, 1.43, shelfZ + 0.15];
  ground(2.72, 0.52, shelfX, shelfZ, 0.65, utilityWall);
  for (const x of [-1.34, 1.34]) {
    for (const z of [-0.222, 0.222]) box(0.052, 2.41, 0.052, cabinetPaint, x, 1.205, z, shelf, 0.005);
  }
  for (const y of [0.27, ...PROJECT_SHELF_HEIGHTS, 2.37]) {
    box(2.72, 0.044, 0.5, pine, 0, y, 0, shelf, 0.004);
    box(2.75, 0.058, 0.023, cabinetPaint, 0, y - 0.023, 0.245, shelf);
    for (const x of [-1.34, 1.34]) {
      rod(0.006, 0.004, alu, x, y - 0.032, 0.26, "z", shelf);
    }
  }
  const strip = glow({ color: 0xd3e5e9 });
  for (const y of [1.63, 2.31]) {
    box(2.42, 0.023, 0.039, alu, 0, y, 0.19, shelf, 0.005);
    box(2.36, 0.006, 0.013, strip, 0, y - 0.009, 0.196, shelf);
  }
  const projectShelf = buildProjectShelf(shelf, { lit, glow, drawn });
  projectShelf.setProjects(data.projects);

  const bins = [0x344f63, 0x637580, 0x2e4146].map((color) => lit({ ...finish.plastic, color, roughness: 0.79 }));
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.88, y = 0.298, bin = bins[i];
    box(0.64, 0.29, 0.369, bin, x, y + 0.14, 0.01, shelf, 0.015);
    box(0.655, 0.029, 0.385, bin, x, y + 0.28, 0.01, shelf, 0.008);
    box(0.16, 0.04, 0.009, frameMat, x, y + 0.204, 0.196, shelf);
    box(0.095, 0.03, 0.008, alu, x, y + 0.09, 0.196, shelf);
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

  /* a picture in a slim black frame with a white mount, behind glass */
  const framed = (w: number, h: number, mount: number, picture: THREE.Material, x: number, y: number, parent = sideWall) => {
    shadow(w, h, x, y, parent);
    const g = add(new THREE.Group(), x, y, WALL + 0.009, parent);
    const bar = 0.018, deep = 0.042;
    for (const [bw, bh, bx, by] of [[w + bar * 2, bar, 0, h / 2 + bar / 2], [w + bar * 2, bar, 0, -h / 2 - bar / 2], [bar, h, -w / 2 - bar / 2, 0], [bar, h, w / 2 + bar / 2, 0]])
      box(bw, bh, deep, frameMat, bx, by, deep / 2, g, 0.002).receiveShadow = false;
    box(w, h, 0.006, paper, 0, 0, 0.022, g).receiveShadow = false;
    sheet(w - mount * 2, h - mount * 2, picture, 0, 0, 0.0255, g);
    sheet(w, h, glass, 0, 0, 0.037, g);
    return g;
  };

  const makeExhibitScreen = (page: ExhibitPage, parent: THREE.Group, width: number, height: number, depth: number): ExhibitScreen => {
    const pixels = glow({
      map: drawn(640, 360, (c) => {
        c.fillStyle = "#e8edf3"; c.fillRect(0, 0, 640, 360);
        c.fillStyle = "#28375a"; c.textAlign = "center"; c.textBaseline = "middle";
        c.font = "700 34px system-ui";
        c.fillText(EXHIBIT_PAGES[page].screenTitle, 320, 180, 590);
      }),
    });
    sheet(width, height, pixels, 0, 0, depth, parent);
    image(exhibitPreview(page, "wide"), (texture) => {
      pixels.map?.dispose();
      pixels.map = texture;
      pixels.needsUpdate = true;
      rebase(pixels, 0xffffff);
    });
    return {
      center: parent.localToWorld(new THREE.Vector3(0, 0, depth)),
      normal: new THREE.Vector3(0, 0, 1).transformDirection(parent.matrixWorld),
      width,
      height,
      corners: [-1, 1].flatMap((x) => [-1, 1].map((y) =>
        parent.localToWorld(new THREE.Vector3(x * width / 2, y * height / 2, depth))
      )),
    };
  };

  /* ---------- research display and framed publications ---------- */
  const researchAt: V3 = [6.15, 1.50, WALL + 0.18];
  const researchPageDisplay = add(new THREE.Group(), 0, 0, 0, sideWall);
  researchPageDisplay.visible = false;
  const posterWidth = 1.57, posterHeight = posterWidth * 9 / 16;
  const posterX = 6.62;
  const poster = add(new THREE.Group(), posterX, researchAt[1], WALL + 0.052, researchPageDisplay);
  const mountMetal = lit({ ...finish.powderCoat, color: 0x5b646b, metalness: 0.46, roughness: 0.43 });
  shadow(posterWidth + 0.13, posterHeight + 0.14, posterX, researchAt[1], researchPageDisplay);
  for (const x of [-0.56, 0.56]) box(0.05, 0.63, 0.045, mountMetal, x, 0, -0.011, poster, 0.005);
  box(posterWidth + 0.13, posterHeight + 0.13, 0.048, mountMetal, 0, 0, 0.023, poster, 0.009);
  box(posterWidth + 0.034, posterHeight + 0.04, 0.01, frameMat, 0, 0, 0.05, poster, 0.003);
  const researchScreen = makeExhibitScreen("research", poster, posterWidth, posterHeight, 0.057);
  const posterGlass = new THREE.MeshPhysicalMaterial({
    color: 0xe0e8ee, roughness: 0.23, clearcoat: 0.8, transparent: true, opacity: 0.04, depthWrite: false,
  });
  sheet(posterWidth, posterHeight, posterGlass, 0, 0, 0.058, poster);
  for (const x of [-0.817, 0.817]) for (const y of [-0.478, 0.478]) {
    rod(0.008, 0.005, alu, x, y, 0.051, "z", poster);
  }
  rod(0.0033, 0.002, glow({ color: 0xaadead }), 0.73, -0.484, 0.052, "z", poster);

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
    const x = 5.03 + (i % 2) * 0.417, y = i < 2 ? 1.866 : 1.322;
    framed(0.352, 0.462, 0.025, lit({ ...finish.paper, map: tex, roughness: 0.94 }), x, y, researchPageDisplay);
  });

  /* ---------- hackathons: a badge on a lanyard for each result ---------- */
  const awardsAt: V3 = [15.32, 1.72, WALL];
  {
    const railY = 2.03, z = WALL + 0.054, spacing = 0.239;
    const railWidth = (data.badges.length - 1) * spacing + 0.27;
    box(railWidth, 0.027, 0.025, steel, awardsAt[0], railY, WALL + 0.016, sideWall, 0.003);
    for (const end of [-1, 1]) rod(0.005, 0.006, alu, awardsAt[0] + end * (railWidth / 2 - 0.026), railY, WALL + 0.031, "z", sideWall);
    const woven = drawn(64, 320, (c) => {
      c.fillStyle = "#ececea"; c.fillRect(0, 0, 64, 320);
      c.fillStyle = "rgba(28,30,33,0.18)";
      for (let x = 4; x < 61; x += 4) c.fillRect(x, 0, 1, 320);
      c.strokeStyle = "rgba(45,48,52,0.13)";
      for (let y = -64; y < 320; y += 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(64, y + 42); c.stroke(); }
      for (const x of [2, 60]) {
        c.fillStyle = "rgba(15,18,23,0.29)"; c.fillRect(x, 0, 2, 320);
        c.fillStyle = "rgba(255,255,255,0.52)";
        for (let y = 3; y < 320; y += 5) c.fillRect(x + 1, y, 1.2, 2.5);
      }
    });
    const pvc = lit({ ...finish.plastic, color: 0xb5b8b7, roughness: 0.58, transparent: true, opacity: 0.59, depthWrite: false });
    const cover = lit({ color: 0xe4edf1, roughness: 0.24, transparent: true, opacity: 0.10, depthWrite: false });
    const weld = lit({ ...finish.plastic, color: 0xc2c7c7, roughness: 0.49, transparent: true, opacity: 0.53, depthWrite: false });
    const claspGeometry = new THREE.TorusGeometry(0.007, 0.0015, 8, 22);
    const finishes = [
      { ink: "#263b51", band: 0x3f536d, w: 0.163, h: 0.224, drop: 0.300, lean: -0.007, roll: 0.054 },
      { ink: "#494064", band: 0x544b64, w: 0.151, h: 0.211, drop: 0.332, lean: 0.009, roll: -0.039 },
      { ink: "#295159", band: 0x3f6264, w: 0.167, h: 0.218, drop: 0.293, lean: 0.005, roll: 0.025 },
      { ink: "#394555", band: 0x414f5d, w: 0.155, h: 0.228, drop: 0.321, lean: -0.010, roll: -0.062 },
      { ink: "#634148", band: 0x644850, w: 0.159, h: 0.211, drop: 0.302, lean: 0.009, roll: 0.046 },
      { ink: "#4a5059", band: 0x4d555c, w: 0.167, h: 0.219, drop: 0.317, lean: -0.006, roll: -0.016 },
    ];

    data.badges.forEach((b, i) => {
      const x = awardsAt[0] + (i - (data.badges.length - 1) / 2) * spacing;
      const { ink, band, w, h, drop, lean, roll } = finishes[i % finishes.length];
      rod(0.005, 0.041, alu, x, railY, z - 0.014, "z", sideWall);
      rod(0.008, 0.004, alu, x, railY, z + 0.008, "z", sideWall);
      const hang = add(new THREE.Group(), x, railY, z, sideWall);
      const strap = lit({ ...finish.weave, bumpScale: 0.0005, map: woven, color: band, roughness: 0.92 });
      for (const side of [-1, 1]) {
        const width = side === -1 ? 0.016 : 0.018;
        const folded = i % 3 === 1;
        const points = [
          [side * 0.006, 0.002, 0],
          [side * (folded ? 0.012 : 0.018 + 0.002 * (i % 3)), -drop * 0.27, side * 0.006],
          [lean + side * (folded ? 0.008 : 0.013), -drop * 0.70, 0.009 - side * 0.013],
          [lean + side * 0.0035, -drop, 0.008],
        ].map(([px, py, pz]) => new THREE.Vector3(px, py, pz));
        const twist = folded && side === 1 ? 1.03 : side * (0.35 + 0.13 * ((i + 1) % 3));
        const ribbon = lanyardRibbon(points, width, twist);
        const webbing = add(new THREE.Mesh(ribbon, strap), 0, 0, 0, hang);
        webbing.castShadow = webbing.receiveShadow = true;
      }
      box(0.023, 0.014, 0.006, steel, lean, -drop + 0.001, 0.008, hang, 0.002);
      const swivel = add(new THREE.Mesh(claspGeometry, alu), lean, -drop - 0.010, 0.009, hang);
      swivel.scale.set(0.71, 0.91, 1);
      swivel.rotation.y = Math.PI * 0.23;
      const clasp = add(new THREE.Mesh(claspGeometry, alu), lean, -drop - 0.027, 0.012, hang);
      clasp.scale.set(0.83, 1.85, 1);
      box(0.0032, 0.011, 0.0032, alu, lean + 0.006, -drop - 0.028, 0.013, hang, 0.001);

      const slotY = h / 2 - 0.014, slotDrop = -drop - 0.039;
      const badge = add(new THREE.Group(), lean, slotDrop, 0.009, hang);
      badge.rotation.set(-0.08 + 0.035 * (i % 3), 0.08 * (i % 2 ? 1 : -1), roll);
      const center = -slotY;
      shadow(w, h, x + lean, railY + slotDrop + center, sideWall);
      const sleeve = badgeSleeve(w, h, slotY);
      add(new THREE.Mesh(sleeve.back, pvc), 0, center, -0.003, badge).renderOrder = 1;
      add(new THREE.Mesh(sleeve.front, cover), 0, center, 0.0022, badge).renderOrder = 2;
      add(new THREE.Mesh(sleeve.seal, weld), 0, center, 0.0028, badge).renderOrder = 3;

      const insertW = w - 0.013, insertH = h - 0.034, paperY = center - 0.009;
      const width = 520, height = Math.round(width * insertH / insertW);
      const card = drawn(width, height, (c) => {
        const header = Math.round(height * 0.415);
        c.fillStyle = i % 2 ? "#eceae4" : "#f3f1ea"; c.fillRect(0, 0, width, height);
        c.fillStyle = ink; c.fillRect(0, 0, width, header);
        c.save();
        c.beginPath(); c.rect(0, 0, width, header); c.clip();
        c.strokeStyle = "rgba(240,245,245,0.14)"; c.lineWidth = 2;
        for (let n = 0; n < 8; n++) {
          c.beginPath(); c.ellipse(width + i * 13, header - 28, 64 + 17 * n, 42 + 12 * n, -0.57, 0, Math.PI * 2); c.stroke();
        }
        c.restore();
        c.fillStyle = "#e6ebea";
        if (b.year) { c.font = `500 30px ${data.font}`; c.fillText(b.year, 36, 48); }
        const titleTop = b.year ? 72 : 38;
        const titleSpace = header - titleTop - 16;
        const words = b.event.toUpperCase().split(" ");
        let titleLines: string[] = [], leading = 0;
        for (let size = 51; size >= 29; size -= 2) {
          c.font = `700 ${size}px ${data.font}`;
          leading = size + 4;
          titleLines = [""];
          for (const word of words) {
            const current = titleLines[titleLines.length - 1];
            const next = current ? `${current} ${word}` : word;
            if (current && c.measureText(next).width > width - 72) titleLines.push(word);
            else titleLines[titleLines.length - 1] = next;
          }
          if (titleLines.length * leading <= titleSpace) break;
        }
        c.fillStyle = "#fffdf6";
        c.textBaseline = "top";
        titleLines.forEach((line, n) => c.fillText(line, 36, titleTop + n * leading, width - 72));
        c.textBaseline = "alphabetic";
        c.fillStyle = "#222b31";
        c.font = `700 52px ${data.font}`;
        c.fillText("Issam Alzouby", 36, height * 0.595);
        c.fillStyle = "#afb2af"; c.fillRect(36, height * 0.675, width - 72, 2);
        c.fillStyle = ink;
        c.font = `700 38px ${data.font}`;
        const place = b.place === "1st" ? "First place" : b.place === "2nd" ? "Second place" : b.place;
        c.fillText(place, 36, height * 0.784);
        if (b.note) {
          c.fillStyle = "#525d63"; c.font = `500 28px ${data.font}`;
          wrap(c, b.note, 36, height * 0.874, width - 72, 30, 2);
        }
        c.fillStyle = ink; c.fillRect(0, height - 15, width, 15);
      });
      box(insertW, insertH, 0.0015, paper, 0, paperY, -0.0002, badge);
      sheet(insertW, insertH, lit({ ...finish.paper, map: card, roughness: 0.89 }), 0, paperY, 0.0008, badge);
    });
  }

  /* ---------- scanned workshop props ---------- */
  const load = (name: string, done: (o: THREE.Object3D, size: THREE.Vector3, centre: THREE.Vector3) => void) =>
    loader.load(`/models/garage/${name}/${name}.gltf`, (g) => {
      const o = g.scene;
      o.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      const b = new THREE.Box3().setFromObject(o);
      done(o, b.getSize(new THREE.Vector3()), b.getCenter(new THREE.Vector3()));
    });
  const stand = (name: string, x: number, y: number, z: number, turn = 0, done?: (o: THREE.Object3D) => void, parent: THREE.Object3D = room) => load(name, (o, size, centre) => {
    const pivot = add(new THREE.Group(), x, y, z, parent);
    pivot.rotation.y = turn;
    o.position.set(-centre.x, -(centre.y - size.y / 2), -centre.z);
    pivot.add(o);
    done?.(pivot);
  });

  /* ---------- the bench: timber frame, plywood top, pegboard above ---------- */
  const BENCH = { x: -2.35, w: 3.1, d: 0.72, h: 0.92 }, benchZ = WALL + BENCH.d / 2 + 0.03, topY = BENCH.h;
  const printer = buildPrinter(finish);
  const printerX = BENCH.x - 0.92;
  printer.group.rotation.y = 0.06;
  add(printer.group, printerX, topY, benchZ - 0.035, room);
  const assemblyArea = {
    bed: printer.group.localToWorld(printer.bed),
    exit: printer.group.localToWorld(printer.exit),
  };
  const matZ = benchZ - 0.123, trayZ = benchZ - 0.17;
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
    box(0.69, 0.006, 0.43, cuttingMat, matX, topY + 0.003, matZ);
    const matGrid = drawn(640, 400, (c) => {
      c.strokeStyle = "rgba(210, 237, 232, .21)";
      c.lineWidth = 1;
      for (let x = 0; x <= 640; x += 20) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 400); c.stroke(); }
      for (let y = 0; y <= 400; y += 20) { c.beginPath(); c.moveTo(0, y); c.lineTo(640, y); c.stroke(); }
    });
    const grid = sheet(0.68, 0.42, new THREE.MeshBasicMaterial({ map: matGrid, transparent: true, depthWrite: false }), matX, topY + 0.0065, matZ);
    grid.rotation.x = -Math.PI / 2;
    const trayX = BENCH.x + 1.04;
    box(0.25, 0.012, 0.18, tray, trayX, topY + 0.006, trayZ);
    for (const side of [-1, 1]) {
      box(0.25, 0.022, 0.012, tray, trayX, topY + 0.016, trayZ + side * 0.084);
      box(0.012, 0.022, 0.16, tray, trayX + side * 0.119, topY + 0.016, trayZ);
    }
    for (let i = 0; i < 5; i++) {
      const screw = rod(0.007, 0.04, alu, trayX - 0.08 + i * 0.035, topY + 0.017, trayZ - 0.03, "z");
      screw.rotation.y = i * 0.12;
    }

    const columns = 14, rows = 14, pitch = 0.058, gap = 0.021;
    const panelWidth = columns * pitch, panelHeight = rows * pitch;
    const pegboard = add(new THREE.Group(), BENCH.x + 0.27, 1.695, WALL + 0.078);
    pegboard.name = "Workbench pegboard";
    const holeX = (bay: number, col: number) => bay * (panelWidth + gap) / 2 + (col + 0.5) * pitch - panelWidth / 2;
    const holeY = (row: number) => (row + 0.5) * pitch - panelHeight / 2;
    const boardFace = lit({ ...finish.powderCoat, color: 0x637580, roughness: 0.74, metalness: 0.32 });
    const boardEdge = lit({ ...finish.aluminum, color: 0x596975, roughness: 0.61, metalness: 0.48 });
    const panelGeometry = perforatedPanel(columns, rows, pitch);
    shadow(2 * panelWidth + gap, panelHeight, pegboard.position.x, pegboard.position.y, room);
    for (const bay of [-1, 1]) {
      const center = bay * (panelWidth + gap) / 2;
      const panel = add(new THREE.Mesh(panelGeometry, [boardFace, boardEdge]), center, 0, 0, pegboard);
      panel.receiveShadow = true;
      // Folded edges and wall spacers leave a recess behind the open bores.
      box(panelWidth - 0.014, panelHeight - 0.014, 0.01, trim, center, 0, -0.062, pegboard);
      for (const side of [-1, 1]) {
        const x = center + side * (panelWidth / 2 + 0.001);
        const y = side * (panelHeight / 2 + 0.001);
        box(0.016, panelHeight + 0.018, 0.05, boardEdge, x, 0, -0.022, pegboard, 0.003);
        box(panelWidth - 0.013, 0.016, 0.05, boardEdge, center, y, -0.022, pegboard, 0.003);
        for (const end of [-1, 1]) {
          const footX = center + end * (panelWidth / 2 - 0.052);
          const footY = side * (panelHeight / 2 - 0.048);
          rod(0.025, 0.052, steel, footX, footY, -0.052, "z", pegboard);
          rod(0.011, 0.006, alu, footX, footY, 0.002, "z", pegboard);
          box(0.011, 0.0028, 0.001, steel, footX, footY, 0.0055, pegboard);
        }
      }
    }

    // Place each scanned tool against its hook using the asset's own dimensions.
    const hangTool = (name: string, x: number, y: number, lead: number, flip: boolean) => load(name, (o, size, centre) => {
      const dimensions = size.toArray();
      const [longest, , thinnest] = [0, 1, 2].sort((a, b) => dimensions[b] - dimensions[a]);
      const up = new THREE.Vector3().setComponent(longest, flip ? -1 : 1);
      const out = new THREE.Vector3().setComponent(thinnest, 1);
      const across = new THREE.Vector3().crossVectors(up, out);
      const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, out)).invert();
      o.quaternion.copy(turn);
      o.position.copy(centre).applyQuaternion(turn).negate();
      const pivot = add(new THREE.Group(), x, y + lead - dimensions[longest] / 2, 0.027 + dimensions[thinnest] / 2, pegboard);
      pivot.add(o);
    });
    const toolRow = holeY(10);
    const hooks = [
      { name: "combination_wrench", col: 2, lead: 0.055, spread: 0.018, flip: false },
      { name: "ratchet_wrench", col: 5, lead: 0.048, spread: 0.017, flip: false },
      { name: "pliers", col: 8, lead: 0.051, spread: 0.021, flip: false },
      { name: "tongue_groove_pliers", col: 11, lead: 0.060, spread: 0.025, flip: true },
    ];
    for (const { name, col, lead, spread, flip } of hooks) {
      const x = holeX(-1, col);
      box(0.079, 0.024, 0.017, steel, x, toolRow, 0.008, pegboard, 0.003);
      for (const side of [-1, 1]) {
        rod(0.005, 0.058, alu, x + side * spread, toolRow, 0.04, "z", pegboard);
        rod(0.005, 0.014, alu, x + side * spread, toolRow + 0.004, 0.066, "y", pegboard);
      }
      hangTool(name, x, toolRow, lead, flip);
    }

    const screwdriverX = holeX(1, 2), screwdriverY = holeY(7);
    box(0.17, 0.034, 0.049, steel, screwdriverX, screwdriverY, 0.023, pegboard, 0.006);
    for (const x of [-0.037, 0.037]) {
      box(0.032, 0.017, 0.02, alu, screwdriverX + x, screwdriverY, 0.051, pegboard, 0.003);
    }
    hangTool("screwdrivers_02", screwdriverX, screwdriverY, 0.074, true);

    const socketRail = add(new THREE.Group(), holeX(-1, 6), holeY(3), 0, pegboard);
    box(0.545, 0.033, 0.017, steel, 0, -0.002, 0.008, socketRail, 0.003);
    box(0.545, 0.014, 0.067, steel, 0, -0.008, 0.041, socketRail, 0.003);
    for (const x of [-0.245, 0.245]) rod(0.008, 0.006, alu, x, 0.002, 0.018, "z", socketRail);
    for (let i = 0; i < 7; i++) {
      const r = 0.016 + 0.0016 * i, h = 0.036 + 0.003 * i;
      const section = [[0, 0], [r * 0.88, 0], [r, 0.005], [r, h - 0.004], [r * 0.91, h], [r * 0.62, h], [r * 0.62, h - 0.013], [0, h - 0.013]];
      const socket = new THREE.Mesh(new THREE.LatheGeometry(section.map(([x, y]) => new THREE.Vector2(x, y)), 16), alu);
      add(socket, (i - 3) * 0.067, -0.001, 0.044, socketRail);
      socket.castShadow = socket.receiveShadow = true;
    }

    const boardShelf = (x: number, top: number, width: number, depth: number) => {
      box(width, 0.026, depth, [plyEdge, plyEdge, pine, pine, plyEdge, plyEdge], x, top - 0.013, depth / 2 + 0.005, pegboard, 0.003);
      box(width, 0.024, 0.011, steel, x, top - 0.004, depth + 0.006, pegboard, 0.002);
      const run = depth - 0.038, drop = 0.084;
      for (const side of [-1, 1]) {
        const bracketX = x + side * (width / 2 - 0.064);
        box(0.031, 0.123, 0.014, steel, bracketX, top - 0.077, 0.007, pegboard, 0.002);
        const brace = box(0.024, 0.017, Math.hypot(run, drop), boardEdge, bracketX, top - 0.072, 0.019 + run / 2, pegboard, 0.002);
        brace.rotation.x = -Math.atan2(drop, run);
        rod(0.009, 0.006, alu, bracketX, top - 0.113, 0.016, "z", pegboard);
      }
    };

    const supplyShelfY = 0.153;
    boardShelf(0.416, supplyShelfY, 0.70, 0.18);
    for (const [i, label] of ["M3", "M4", "M5"].entries()) {
      const x = 0.416 + (i - 1) * 0.198, y = supplyShelfY, z = 0.087;
      const bin = bins[i];
      box(0.18, 0.014, 0.136, bin, x, y + 0.007, z, pegboard, 0.002);
      box(0.18, 0.080, 0.008, bin, x, y + 0.049, z - 0.064, pegboard, 0.002);
      box(0.18, 0.047, 0.010, bin, x, y + 0.031, z + 0.063, pegboard, 0.002);
      for (const side of [-1, 1]) box(0.008, 0.069, 0.124, bin, x + side * 0.086, y + 0.042, z, pegboard, 0.002);
      const ink = drawn(144, 48, (c) => {
        c.fillStyle = "#eeeddf"; c.fillRect(0, 0, 144, 48);
        c.font = "700 34px monospace"; c.textAlign = "center";
        c.fillStyle = "#27333a"; c.fillText(label, 72, 36);
      });
      sheet(0.061, 0.020, lit({ ...finish.paper, map: ink, roughness: 0.9 }), x, y + 0.031, z + 0.069, pegboard);
    }

    const lowerShelfY = -0.237;
    boardShelf(0.491, lowerShelfY, 0.49, 0.20);
    stand("measuring_tape_01", 0.365, lowerShelfY, 0.102, -0.28, undefined, pegboard);
    const bitsX = 0.611, bitsZ = 0.106;
    box(0.177, 0.042, 0.09, tray, bitsX, lowerShelfY + 0.021, bitsZ, pegboard, 0.005);
    for (let i = 0; i < 6; i++) {
      const length = 0.035 + i * 0.009;
      const x = bitsX + (i - 2.5) * 0.023;
      rod(0.0035 + i * 0.00055, length, alu, x, lowerShelfY + 0.039 + length / 2, bitsZ, "y", pegboard);
    }
  }
  stand("Drill_01", BENCH.x + 0.88, topY, benchZ - 0.245, 0.5);
  stand("circuit_board", BENCH.x + 0.26, topY + 0.006, matZ, -0.25, (p) => p.scale.setScalar(0.8));
  stand("desk_lamp_arm_01", BENCH.x - 0.55, topY, benchZ - 0.22, 2.3, (p) => p.scale.setScalar(0.52));

  /* ---------- the tool, on the wall-mounted TV ---------- */
  const screenAt: V3 = [1.98, 1.67, WALL];
  let tvPanel: THREE.Mesh | null = null;
  const screenMat = glow({ color: 0x15181c });
  {
    const W = 1.24, H = W * 9 / 16, rim = 0.016, chin = 0.033;
    const frameW = W + rim * 2, frameH = H + rim + chin, frameY = (rim - chin) / 2;
    const tv = add(new THREE.Group(), ...screenAt);
    tv.name = "Wall-mounted TV";
    const casing = lit({ ...finish.plastic, color: 0x171b1e, roughness: 0.72 });
    const aluminum = lit({ ...finish.aluminum, color: 0x343a40, metalness: 0.68, roughness: 0.39 });
    const black = lit({ color: 0x090b0d, roughness: 0.81 });
    shadow(frameW, frameH, screenAt[0], screenAt[1] + frameY, room);

    box(0.45, 0.24, 0.023, steel, 0, 0.02, 0.022, tv, 0.004);
    for (const x of [-0.17, 0.17]) box(0.035, 0.33, 0.045, steel, x, -0.005, 0.055, tv, 0.003);
    box(W - 0.14, H - 0.098, 0.056, casing, 0, -0.028, 0.094, tv, 0.013);
    box(frameW, frameH, 0.029, casing, 0, frameY, 0.126, tv, 0.006);

    // The panel sits behind an aluminum lip and a slightly thicker lower speaker bar.
    const bezelZ = 0.151;
    box(frameW, rim, 0.018, aluminum, 0, H / 2 + rim / 2, bezelZ, tv, 0.003);
    for (const x of [-1, 1]) box(rim, H, 0.018, aluminum, x * (W + rim) / 2, 0, bezelZ, tv, 0.002);
    const chinY = -(H + chin) / 2;
    box(frameW, chin, 0.021, aluminum, 0, chinY, bezelZ, tv, 0.004);
    box(W - 0.40, 0.0025, 0.002, casing, 0, chinY - 0.011, 0.162, tv);

    const grille = drawn(472, 34, (c) => {
      for (const y of [12, 24]) {
        for (let x = 6; x < 469; x += 10) {
          c.fillStyle = "rgba(7,9,11,0.88)";
          c.beginPath(); c.arc(x + (y === 24 ? 3 : 0), y, 2.5, 0, Math.PI * 2); c.fill();
          c.strokeStyle = "rgba(181,187,191,0.22)";
          c.beginPath(); c.arc(x + (y === 24 ? 3 : 0), y, 3.2, 0.15, Math.PI - 0.12); c.stroke();
        }
      }
    });
    const speaker = lit({ map: grille, transparent: true, depthWrite: false, roughness: 0.76 });
    for (const x of [-0.397, 0.397]) sheet(0.285, 0.019, speaker, x, chinY, 0.1625, tv);
    box(0.055, 0.011, 0.008, black, 0.553, chinY + 0.001, 0.16, tv, 0.002);
    rod(0.0027, 0.0012, glow({ color: 0xb5daee }), 0.567, chinY + 0.001, 0.165, "z", tv);

    for (const y of [-0.177, -0.207, -0.237]) {
      box(0.002, 0.015, 0.023, aluminum, -(W - 0.14) / 2, y, 0.091, tv);
      box(0.002, 0.009, 0.017, black, -(W - 0.14) / 2 - 0.0015, y, 0.091, tv);
    }
    const wiring = new THREE.CatmullRomCurve3([
      [-0.22, -0.23, 0.063], [-0.239, -0.37, 0.075], [-0.224, -0.434, 0.048], [-0.205, -0.478, 0.021],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    add(new THREE.Mesh(new THREE.TubeGeometry(wiring, 20, 0.0036, 8), trim), 0, 0, 0, tv);
    box(0.019, 0.39, 0.016, casing, -0.205, -0.666, 0.017, tv, 0.002);
    box(0.058, 0.073, 0.024, casing, -0.205, -0.878, 0.013, tv, 0.003);

    const tvGlass = new THREE.MeshPhysicalMaterial({
      color: 0x9eacbb, roughness: 0.12, metalness: 0.35, clearcoat: 0.75, clearcoatRoughness: 0.095,
      transparent: true, opacity: 0.14, depthWrite: false,
    });
    tvPanel = sheet(W, H, screenMat, 0, 0, 0.147, tv);
    sheet(W, H, tvGlass, 0, 0, 0.152, tv);
    image(data.screen.poster, (t) => {
      if (screenMat.map) return; // the video got there first
      screenMat.map = t; screenMat.needsUpdate = true; rebase(screenMat, 0xe7ebef);
    });
  }
  /* The clip is fetched the first time the TV comes into view, and plays only while it is in view. */
  const tvVideo = document.createElement("video");
  Object.assign(tvVideo, { muted: true, loop: true, playsInline: true, preload: "none" });
  tvVideo.setAttribute("muted", "");
  tvVideo.setAttribute("playsinline", "");
  let tvVideoOn = false;
  const showTvVideo = (inView: boolean) => {
    if (inView === tvVideoOn) return;
    tvVideoOn = inView;
    if (!inView) { tvVideo.pause(); return; }
    if (!tvVideo.src) {
      tvVideo.src = data.screen.video;
      tvVideo.addEventListener("playing", () => {
        const t = new THREE.VideoTexture(tvVideo);
        t.colorSpace = THREE.SRGBColorSpace;
        screenMat.map?.dispose();
        screenMat.map = t; screenMat.needsUpdate = true; rebase(screenMat, 0xe7ebef); refresh();
      }, { once: true });
    }
    tvVideo.play().catch(() => { tvVideoOn = false; }); // a browser that will not play it keeps the still
  };
  const tvSeen = new THREE.Frustum(), tvView = new THREE.Matrix4();

  /* ---------- photos: a grid of framed prints ---------- */
  const photosAt: V3 = [17.65, 1.64, WALL];
  data.photos.slice(0, 8).forEach((src, i) => {
    const pic = lit({ ...finish.paper, color: 0x2a2e33, roughness: 0.69 });
    image(src, (t) => { cover(t, 1); pic.map = t; pic.needsUpdate = true; rebase(pic, 0xffffff); });
    framed(0.4, 0.4, 0.035, pic, photosAt[0] + ((i % 4) - 1.5) * 0.48, photosAt[1] + (i < 4 ? 0.24 : -0.24));
  });

  /* ---------- affiliations: stickers on the tool cabinet ---------- */
  const cabinetAt: V3 = [13.62, 0.98, WALL + 0.32];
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

  /* ---------- classroom smart board ---------- */
  const boardWidth = 2.08, boardHeight = boardWidth * 9 / 16;
  const boardAt: V3 = [11.60, 1.56, WALL + 0.12];
  const board = add(new THREE.Group(), ...boardAt, sideWall);
  const caseWidth = boardWidth + 0.106, caseHeight = boardHeight + 0.134;
  const rear = lit({ ...finish.powderCoat, color: 0x3d454c, metalness: 0.5, roughness: 0.44 });
  const displayBlack = lit({ ...finish.plastic, color: 0x0b1014, roughness: 0.48 });
  const bezel = lit({ ...finish.plastic, color: 0x161d23, roughness: 0.43 });
  shadow(caseWidth, caseHeight, boardAt[0], boardAt[1] - 0.03, sideWall);
  for (const x of [-0.55, 0.55]) {
    box(0.065, 0.9, 0.065, steel, x, 0, -0.083, board, 0.007);
    rod(0.013, 0.012, alu, x, -0.4, -0.046, "z", board);
  }
  box(caseWidth - 0.07, caseHeight - 0.054, 0.084, rear, 0, -0.033, -0.033, board, 0.016);
  box(caseWidth, caseHeight, 0.041, bezel, 0, -0.02, 0.017, board, 0.013);
  box(boardWidth + 0.046, boardHeight + 0.042, 0.01, displayBlack, 0, 0, 0.041, board, 0.006);

  const screenDepth = 0.049;
  const presentationScreen = makeExhibitScreen("presentations", board, boardWidth, boardHeight, screenDepth);
  const displayGlass = new THREE.MeshPhysicalMaterial({
    color: 0xcfdfef, metalness: 0.17, roughness: 0.17,
    clearcoat: 0.8, transparent: true, opacity: 0.06, depthWrite: false,
  });
  sheet(boardWidth, boardHeight, displayGlass, 0, 0, screenDepth + 0.001, board);
  const chin = -boardHeight / 2 - 0.049;
  box(caseWidth - 0.037, 0.061, 0.017, rear, 0, chin, 0.039, board, 0.007);
  const grille = drawn(256, 32, (c) => {
    c.fillStyle = "#14181b";
    for (const y of [11, 21]) for (let x = 6; x < 250; x += 8) {
      c.beginPath(); c.arc(x, y, 2.15, 0, Math.PI * 2); c.fill();
    }
  });
  const perforations = lit({ map: grille, transparent: true, depthWrite: false, roughness: 0.78 });
  for (const x of [-0.68, 0.6]) sheet(0.45, 0.037, perforations, x, chin, 0.049, board);
  for (let i = 0; i < 3; i++) rod(0.006, 0.003, alu, 0.9 + i * 0.026, chin, 0.049, "z", board);
  rod(0.0032, 0.003, glow({ color: 0x7bd7be }), 0.991, chin, 0.049, "z", board);
  rod(0.006, 0.002, displayBlack, 0, boardHeight / 2 + 0.023, 0.041, "z", board);

  const trayY = chin - 0.083;
  box(0.78, 0.016, 0.104, alu, 0, trayY, 0.05, board, 0.005);
  box(0.76, 0.008, 0.074, bezel, 0, trayY + 0.011, 0.056, board, 0.003);
  box(0.78, 0.015, 0.011, rear, 0, trayY + 0.007, 0.1, board, 0.004);
  for (const [index, x] of [-0.23, 0.06].entries()) {
    rod(0.008, 0.17, index ? alu : bezel, x, trayY + 0.023, 0.058, "x", board);
    rod(0.007, 0.021, displayBlack, x + 0.083, trayY + 0.023, 0.058, "x", board);
  }
  const cableRun = new THREE.CatmullRomCurve3([
    [0.71, chin - 0.005, -0.045], [0.75, chin - 0.081, -0.064],
    [0.79, chin - 0.158, -0.086], [0.79, 0.07 - boardAt[1], -0.086],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  add(new THREE.Mesh(new THREE.TubeGeometry(cableRun, 24, 0.0047, 8), displayBlack), 0, 0, 0, board);

  /* ---------- lecture projection screen ---------- */
  const speakingAt: V3 = [9.05, 1.58, WALL + 0.13];
  const speakingPageDisplay = add(new THREE.Group(), 0, 0, 0, sideWall);
  speakingPageDisplay.visible = false;
  const drop = add(new THREE.Group(), ...speakingAt, speakingPageDisplay);
  const fabricWidth = 2.13, fabricHeight = fabricWidth * 9 / 16;
  const cloth = lit({ ...finish.paper, color: 0xdddfdb, roughness: 0.98 });
  const casing = lit({ ...finish.powderCoat, color: 0xc8cbd0, metalness: 0.37, roughness: 0.57 });
  shadow(fabricWidth + 0.2, fabricHeight + 0.24, speakingAt[0], speakingAt[1], speakingPageDisplay);
  const rollerY = fabricHeight / 2 + 0.116;
  for (const x of [-0.925, 0.925]) {
    box(0.033, 0.12, 0.155, steel, x, rollerY, -0.043, drop, 0.004);
    box(0.012, 0.037, 0.109, alu, x, rollerY - 0.04, -0.065, drop, 0.003);
  }
  box(fabricWidth + 0.235, 0.077, 0.119, casing, 0, rollerY, 0.039, drop, 0.018);
  box(fabricWidth + 0.123, 0.009, 0.020, displayBlack, 0, rollerY - 0.039, 0.076, drop, 0.002);
  sheet(fabricWidth + 0.103, fabricHeight + 0.147, cloth, 0, 0.024, 0.074, drop);
  const speakingScreen = makeExhibitScreen("speaking", drop, fabricWidth, fabricHeight, 0.076);
  for (const x of [-1, 1]) {
    box(0.016, fabricHeight + 0.147, 0.005, displayBlack, x * (fabricWidth / 2 + 0.043), 0.026, 0.075, drop);
  }
  const barY = -fabricHeight / 2 - 0.052;
  rod(0.014, fabricWidth + 0.151, bezel, 0, barY, 0.074, "x", drop);
  const pull = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.003, 8, 20), alu);
  pull.scale.set(0.7, 1, 1);
  add(pull, 0, barY - 0.035, 0.075, drop);
  rod(0.0025, 0.025, displayBlack, 0, barY - 0.014, 0.071, "y", drop);

  const projector = add(new THREE.Group(), 0, 1.115, 0.73, drop);
  rod(0.018, 0.27, steel, 0, 0.14, 0, "y", projector);
  box(0.29, 0.089, 0.219, casing, 0, 0, 0, projector, 0.018);
  box(0.102, 0.029, 0.032, displayBlack, 0, -0.035, -0.093, projector, 0.006);
  rod(0.012, 0.004, glow({ color: 0xb2cbf3 }), 0, -0.035, -0.111, "z", projector);
  for (const x of [-0.114, -0.099, 0.099, 0.114]) {
    box(0.0038, 0.025, 0.003, bezel, x, -0.006, 0.11, projector);
  }

  const lecternX = speakingAt[0] - 1.27;
  const lectern = add(new THREE.Group(), lecternX, 0, WALL + 0.38, speakingPageDisplay);
  ground(0.49, 0.42, lecternX, WALL + 0.38, 0.61, speakingPageDisplay);
  box(0.49, 0.052, 0.37, mountMetal, 0, 0.026, 0, lectern, 0.012);
  box(0.285, 0.915, 0.251, mountMetal, 0, 0.497, 0.024, lectern, 0.011);
  box(0.211, 0.722, 0.016, pine, 0, 0.515, 0.157, lectern, 0.005);
  box(0.46, 0.05, 0.343, pine, 0, 0.978, 0, lectern, 0.012).rotation.x = 0.13;
  const neck = new THREE.CatmullRomCurve3([
    [-0.07, 1.001, -0.105], [-0.07, 1.135, -0.105], [-0.052, 1.236, -0.053], [-0.031, 1.242, 0.004],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  add(new THREE.Mesh(new THREE.TubeGeometry(neck, 23, 0.005, 8), displayBlack), 0, 0, 0, lectern);
  rod(0.013, 0.035, bezel, -0.031, 1.242, 0.014, "z", lectern);

  const researchBrowse = add(new THREE.Group(), researchAt[0], 0, WALL + 0.055, sideWall);
  const speakingBrowse = add(new THREE.Group(), speakingAt[0], 0, WALL, sideWall);
  const browseExhibits = buildBrowseExhibits(researchBrowse, speakingBrowse, { lit, glow, drawn });

  function setBrowseLayout(section: BrowseSection, layout: number) {
    browseExhibits.setLayout(section, layout);
    if (section === "speaking") speakingPageDisplay.visible = layout === 1;
  }

  function showPageScreen(page: ExhibitPage) {
    if (page === "research") {
      researchBrowse.visible = false;
      researchPageDisplay.visible = true;
    } else if (page === "speaking") {
      speakingBrowse.visible = false;
      speakingPageDisplay.visible = true;
    }
  }

  const exhibitScreens = {
    research: researchScreen,
    presentations: presentationScreen,
    speaking: speakingScreen,
  };

  // Frame the stops in wall-local coordinates, following the same order as the tour cards.
  const displays: Record<Exclude<GarageStopId, "End">, { target: V3; width: number; height: number; parent: THREE.Object3D; wideOffset?: number }> = {
    Work: { target: projectsAt, width: 2.77, height: 1.83, parent: utilityWall },
    Tool: { target: screenAt, width: 1.52, height: 0.92, parent: room, wideOffset: 0.235 },
    Research: { target: researchAt, width: 2.66, height: 1.19, parent: sideWall },
    Speaking: { target: [speakingAt[0], 1.23, WALL + 0.69], width: 2.76, height: 1.81, parent: sideWall },
    Talks: { target: boardAt, width: caseWidth, height: caseHeight, parent: sideWall },
    Affiliations: { target: cabinetAt, width: 1.36, height: 1.4, parent: sideWall },
    Hackathons: { target: awardsAt, width: 1.65, height: 0.92, parent: sideWall },
    Photos: { target: photosAt, width: 2.1, height: 1.12, parent: sideWall },
  };
  const exhibits = GARAGE_STOP_ORDER.flatMap((stop) => stop === "End" ? [] : [displays[stop]]);
  const lamps = [{ target: [printerX, topY + 0.29, benchZ] as V3, parent: room }, ...exhibits].map(({ target, parent }) => {
    const lamp = new THREE.SpotLight(0xfff4e2, 4, 7, 0.5, 0.8, 1.1);
    lamp.position.set(target[0], CEILING - 0.1, WALL + 1.9);
    lamp.target.position.set(...target);
    parent.add(lamp, lamp.target);
    return lamp;
  });
  const stops: GarageStop[] = exhibits.map(({ target: [x, y, z], width, height, parent, wideOffset = 0.11 }) => {
    const distance = Math.max(2.3, (width + 0.25) / 0.655, (height + 0.55) / 0.65);
    const tallDistance = Math.max(width / 0.27, height / 0.22);
    const world = (point: V3): V3 => parent.localToWorld(new THREE.Vector3(...point)).toArray();
    return {
      wide: [world([x - wideOffset * distance, y - 0.02, z + distance]), world([x - 0.192 * distance, y, z])],
      tall: [world([x, y - 0.1, z + tallDistance]), world([x, y - 0.135 * tallDistance, z])],
    };
  });
  // The closing turn starts where the last exhibit ends.
  stops.push(stops[stops.length - 1]);
  const workbench: GarageStop = {
    wide: [[BENCH.x - 1.16, 1.78, WALL + 4.45], [BENCH.x - 0.71, 1.57, WALL + 0.08]],
    tall: [[BENCH.x - 0.78, 1.9, WALL + 8.15], [BENCH.x - 0.04, 0.96, WALL + 0.08]],
  };
  const assemblyFlight: GarageStop = {
    wide: [[-2.04, 1.83, 8.25], [-2.90, 1.17, -0.65]],
    tall: [[2.2, 1.93, 11.8], [-1.23, 0.72, -0.55]],
  };
  const entrance: GarageStop = {
    wide: [[-0.58, 1.92, 3.45], [-2.74, 1.38, 9.5]],
    tall: [[0.85, 2.02, -0.1], [-3.46, 0.27, 11.85]],
  };

  let lastTime = 0, lastHush = 0, lastBuild = 0;
  function refresh() { update(lastTime, lastHush, lastBuild); }
  function update(time: number, hush = 0, buildProgress = 0, camera?: THREE.Camera, still = false) {
    lastTime = time; lastHush = hush; lastBuild = buildProgress;
    const quiet = 1 - 0.93 * hush;
    for (const { m, base } of tones) m.color.setHex(base).multiplyScalar(quiet);
    for (const lamp of lamps) lamp.intensity = 4 * quiet;
    tube.color.setScalar(quiet);
    printer.update(time, assemblyDoorOpen(buildProgress), buildProgress < FIRST_PRINT);
    halo.opacity = 0.08 * quiet;
    bloom.opacity = 0.25 * quiet;
    if (camera && tvPanel && !still) {
      tvSeen.setFromProjectionMatrix(tvView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      showTvVideo(tvSeen.intersectsObject(tvPanel));
    }

  }
  refresh();

  return { stops, workbench, projectShelf, exhibitScreens, browseExhibits, setBrowseLayout, showPageScreen, assemblyFlight, assemblyArea, duck, entrance, cameraBounds, update };
}
