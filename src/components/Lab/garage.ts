/* The garage. A tidied-up version of the real one: black diamond-tread mats on the back
   wall and the floor, a honeycomb of LED tubes on the ceiling, a timber workbench with a
   pegboard and a wall screen over it. The portfolio hangs on that wall as real things, and
   the page scrolls the camera from one to the next:

     0 the tool      playing on the wall screen over the bench
     1 selected work on the standing display
     2 research      four papers, framed
     3 hackathons    a badge on a lanyard for every result, on a hook rail
     4 photos        a grid of framed prints
     5 affiliations  stickers on the tool cabinet
     6 presentations pinned to the whiteboard
     7 the room, from further back

   The wall to the left of the bench is left bare: the page's introduction sits over it.

   Scene coordinates: metres, y up, the robot at the origin facing +z; the wall stands behind
   it at z = WALL. With the lights off (the black page) each zone waits in the dark and comes
   up when the camera reaches it. The hand tools, drill, lamp, circuit board and tool chest
   are scanned models from Poly Haven (CC0); everything else is built here. */
import * as THREE from "three";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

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
/** where the camera stands and looks, on a wide screen and on a tall one */
export type GarageStop = { wide: [V3, V3]; tall: [V3, V3] };
export type Garage = {
  stops: GarageStop[];
  /** `at`: how far along the stops the page is (0 the first, below 0 before them). `time` in seconds.
      `hush` (0-1) darkens the whole room, for when the camera is inside the robot's head. */
  update: (at: number, time: number, hush?: number) => void;
  setTheme: (light: boolean) => void;
};

export const WALL = -3.2;
/* the displays, in the order the camera visits them: left to right along the wall */
const ZONE = { tool: 0, work: 1, research: 2, hackathons: 3, photos: 4, orgs: 5, talks: 6 };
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

export function buildGarage(scene: THREE.Scene, loader: GLTFLoader, data: GarageData, light: boolean): Garage {
  const room = new THREE.Group();
  scene.add(room);
  const textures = new THREE.TextureLoader();
  const image = (src: string, done?: (t: THREE.Texture) => void) => textures.load(src, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; done?.(t); refresh(); });

  /* Everything that should wait in the dark is registered with the zone it belongs to
     (-1: lit with any of them). `glow` things are unlit pictures and screens. */
  const tones: { m: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial; zone: number; base: number; glow: boolean }[] = [];
  const lit = (zone: number, p: THREE.MeshStandardMaterialParameters) => { const m = new THREE.MeshStandardMaterial(p); tones.push({ m, zone, base: m.color.getHex(), glow: false }); return m; };
  const glow = (zone: number, p: THREE.MeshBasicMaterialParameters = {}) => { const m = new THREE.MeshBasicMaterial({ toneMapped: false, ...p }); tones.push({ m, zone, base: m.color.getHex(), glow: true }); return m; };
  const rebase = (m: THREE.Material, hex: number) => { const t = tones.find((x) => x.m === m); if (t) t.base = hex; };

  const add = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, parent: THREE.Object3D = room) => { o.position.set(x, y, z); parent.add(o); return o; };
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = room) => {
    const mesh = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z, parent);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  const sheet = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = room) => add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), m), x, y, z, parent);
  const rod = (r: number, len: number, m: THREE.Material, x: number, y: number, z: number, axis: "x" | "y" | "z" = "y", parent: THREE.Object3D = room) => {
    const mesh = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), m), x, y, z, parent);
    if (axis === "x") mesh.rotation.z = Math.PI / 2; else if (axis === "z") mesh.rotation.x = Math.PI / 2;
    return mesh;
  };

  /* ---------- the shell: floor, wall, ceiling ---------- */
  /* The mats: black foam with a raised diamond tread. No joints are drawn, so a wall or the
     floor reads as one sheet with only the ridges on it. The tread is drawn here as a height
     field (one long lug per cell, alternating direction) and turned into a normal map. */
  const PITCH = 0.055; // metres from one lug to the next
  const tread = (() => {
    const N = 512, CELLS = 4, cell = N / CELLS;
    const cv = document.createElement("canvas");
    cv.width = cv.height = N;
    const c = cv.getContext("2d", { willReadFrequently: true })!;
    c.fillStyle = "#000"; c.fillRect(0, 0, N, N);
    for (let i = 0; i < CELLS; i++)
      for (let j = 0; j < CELLS; j++) {
        c.save();
        c.translate((i + 0.5) * cell, (j + 0.5) * cell);
        c.rotate(((i + j) % 2 ? 1 : -1) * (Math.PI / 4));
        c.scale(1, 0.3); // long and narrow
        const g = c.createRadialGradient(0, 0, 0, 0, 0, cell * 0.56);
        g.addColorStop(0, "#fff"); g.addColorStop(0.5, "#c8c8c8"); g.addColorStop(1, "#000");
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, cell * 0.56, 0, Math.PI * 2); c.fill();
        c.restore();
      }
    const h = c.getImageData(0, 0, N, N).data, out = c.createImageData(N, N), K = 6;
    const at = (x: number, y: number) => h[(((y + N) % N) * N + ((x + N) % N)) * 4] / 255;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const dx = (at(x + 1, y) - at(x - 1, y)) * K, dy = (at(x, y + 1) - at(x, y - 1)) * K, l = Math.hypot(dx, dy, 1), k = (y * N + x) * 4;
        out.data[k] = (-dx / l * 0.5 + 0.5) * 255; out.data[k + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[k + 3] = 255;
      }
    c.putImageData(out, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
    return tex;
  })();
  const plate = (wide: number, tall: number) => {
    const bumps = tread.clone();
    bumps.repeat.set(wide / (PITCH * 4), tall / (PITCH * 4)); bumps.needsUpdate = true;
    return { normalMap: bumps, normalScale: new THREE.Vector2(1, 1), roughness: 0.5, metalness: 0 };
  };
  const WIDE = 48, MID = 3; // the room is this wide, centred here
  const wallMat = new THREE.MeshStandardMaterial({ ...plate(WIDE, PANEL_TOP) });
  sheet(WIDE, PANEL_TOP, wallMat, MID, PANEL_TOP / 2, WALL).receiveShadow = true;
  const paint = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  sheet(WIDE, CEILING - PANEL_TOP + 2, paint, MID, PANEL_TOP + (CEILING - PANEL_TOP + 2) / 2, WALL - 0.002);
  const trim = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.5 });
  box(WIDE, 0.035, 0.02, trim, MID, PANEL_TOP, WALL + 0.01);
  box(WIDE, 0.09, 0.016, trim, MID, 0.045, WALL + 0.008);
  const DEEP = 16;
  const floorFade = drawn(64, 256, (c) => { // the mats run out toward the viewer instead of ending at an edge
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#fff"); g.addColorStop(0.5, "#fff"); g.addColorStop(0.9, "#000"); g.addColorStop(1, "#000");
    c.fillStyle = g; c.fillRect(0, 0, 64, 256);
  });
  const floorMat = new THREE.MeshStandardMaterial({ ...plate(WIDE, DEEP), alphaMap: floorFade, transparent: true, depthWrite: false });
  const floor = sheet(WIDE, DEEP, floorMat, MID, 0, WALL + DEEP / 2);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.renderOrder = -1;
  const ceiling = sheet(WIDE, DEEP, paint, MID, CEILING, WALL + DEEP / 2); // as deep as the floor, so its front edge is never in view
  ceiling.rotation.x = Math.PI / 2;
  // the lights: LED tubes laid out as a honeycomb, as on the real ceiling
  const tube = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const halo = new THREE.MeshBasicMaterial({ color: 0xbfd6ee, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const bloom = new THREE.MeshBasicMaterial({ color: 0xdfeeff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  {
    const S = 0.62, edges = new Map<string, [number, number, number, number]>();
    for (let row = 0; row < 3; row++)
      for (let col = -9; col <= 20; col++) {
        const cx = col * S * Math.sqrt(3) + (row % 2 ? (S * Math.sqrt(3)) / 2 : 0), cz = WALL + 1.05 + row * S * 1.5;
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k + Math.PI / 6, b = a + Math.PI / 3;
          const x1 = cx + S * Math.cos(a), z1 = cz + S * Math.sin(a), x2 = cx + S * Math.cos(b), z2 = cz + S * Math.sin(b);
          edges.set(`${Math.round((x1 + x2) * 50)},${Math.round((z1 + z2) * 50)}`, [x1, z1, x2, z2]);
        }
      }
    const tubes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.022, 0.03), tube, edges.size);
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
      pools.setMatrixAt(i, m4.compose(mid.clone().setY(CEILING - 0.004), q, new THREE.Vector3(len + 0.3, 1, 0.62)));
      blooms.setMatrixAt(i, m4.compose(mid.clone().setY(CEILING - 0.036), q, new THREE.Vector3(len + 0.05, 1, 0.14)));
      i++;
    });
    room.add(pools, tubes, blooms);
  }

  /* ---------- shared materials ---------- */
  const steel = lit(-1, { color: 0x15171a, roughness: 0.45, metalness: 0.6 });   // powder-coated black
  const alu = lit(-1, { color: 0xb9bfc6, roughness: 0.35, metalness: 0.9 });
  const pine = lit(-1, { color: 0xe6d2b0, roughness: 0.75 });
  const frameMat = lit(-1, { color: 0x0e0f11, roughness: 0.4, metalness: 0.3 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false });
  const shade = new THREE.MeshBasicMaterial({
    color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false,
    map: drawn(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 26, 64, 64, 64); g.addColorStop(0, "#fff"); g.addColorStop(1, "#000"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }),
  });
  shade.alphaMap = shade.map; shade.map = null;
  const shadow = (w: number, h: number, x: number, y: number) => { const m = sheet(w * 1.5, h * 1.5, shade, x + 0.012, y - 0.03, WALL + 0.004); m.renderOrder = -1; return m; };
  /* where something stands on the floor */
  const ground = (w: number, d: number, x: number, z: number, strength = 0.7) => {
    const m = sheet(w * 1.35, d * 1.6, shade.clone(), x, 0.004, z);
    (m.material as THREE.MeshBasicMaterial).opacity = strength;
    m.rotation.x = -Math.PI / 2;
    return m;
  };
  /* the light a screen throws on the wall round it */
  const spill = (zone: number, w: number, h: number, x: number, y: number, z: number, parent: THREE.Object3D = room) => {
    const m = glow(zone, { color: 0x6fa9d8, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
    m.alphaMap = shade.alphaMap;
    return sheet(w * 1.9, h * 2.1, m, x, y, z, parent);
  };
  /* a picture in a slim black frame with a white mount, behind glass */
  const framed = (zone: number, w: number, h: number, mount: number, picture: THREE.Material, x: number, y: number) => {
    shadow(w, h, x, y);
    const g = add(new THREE.Group(), x, y, WALL + 0.012);
    const bar = 0.018, deep = 0.028;
    for (const [bw, bh, bx, by] of [[w + bar * 2, bar, 0, h / 2 + bar / 2], [w + bar * 2, bar, 0, -h / 2 - bar / 2], [bar, h, -w / 2 - bar / 2, 0], [bar, h, w / 2 + bar / 2, 0]])
      box(bw, bh, deep, frameMat, bx, by, deep / 2, g).receiveShadow = false;
    sheet(w, h, glow(zone, { color: 0xf6f5f1 }), 0, 0, 0.006, g);
    sheet(w - mount * 2, h - mount * 2, picture, 0, 0, 0.008, g);
    sheet(w, h, glass, 0, 0, 0.02, g);
    return g;
  };

  /* ---------- research: four papers, framed ---------- */
  const Z0: V3 = [5.05, 1.64, 0];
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
    framed(ZONE.research, 0.47, 0.62, 0.032, glow(ZONE.research, { map: tex }), Z0[0] + (i - 1.5) * 0.59, Z0[1]);
  });

  /* ---------- hackathons: a badge on a lanyard for each result ---------- */
  const Z1: V3 = [7.5, 1.62, 0];
  {
    const railY = 2.04, z = WALL + 0.05;
    box(2.06, 0.03, 0.02, steel, Z1[0], railY, WALL + 0.012);
    const strap = lit(ZONE.hackathons, { color: ACCENT, roughness: 0.8, side: THREE.DoubleSide });
    data.badges.forEach((b, i) => {
      const x = Z1[0] + (i - (data.badges.length - 1) / 2) * 0.335, first = b.place === "1st";
      rod(0.006, 0.07, alu, x, railY, z - 0.012, "z");
      const hang = add(new THREE.Group(), x, railY, z);
      hang.rotation.z = [0.02, -0.03, 0.012, -0.015, 0.03, -0.02][i % 6];
      // the lanyard: two straps coming together at the clip
      for (const s of [-1, 1]) { const st = sheet(0.014, 0.44, strap, s * 0.02, -0.215, 0, hang); st.rotation.z = s * 0.09; }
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
      sheet(0.25, 0.344, glow(ZONE.hackathons, { map: card }), 0, -0.635, 0.004, hang);
      sheet(0.264, 0.358, lit(ZONE.hackathons, { color: 0xdfe6ec, roughness: 0.2, transparent: true, opacity: 0.35 }), 0, -0.635, 0.002, hang); // the clear sleeve
    });
  }

  /* ---------- the bench: timber frame, plywood top, pegboard above ---------- */
  const BENCH = { x: -0.25, w: 3.1, d: 0.72, h: 0.92 }, benchZ = WALL + BENCH.d / 2 + 0.03, topY = BENCH.h;
  {
    const ply = textures.load("/images/lab-room/plywood_diffuse.jpg");
    ply.colorSpace = THREE.SRGBColorSpace; ply.wrapS = ply.wrapT = THREE.RepeatWrapping; ply.repeat.set(3, 0.75); ply.anisotropy = 8;
    const top = lit(-1, { map: ply, color: 0xffffff, roughness: 0.6 });
    const grain = ply.clone(); grain.repeat.set(0.35, 1.6); grain.needsUpdate = true;
    pine.map = grain; pine.needsUpdate = true;
    ground(BENCH.w, BENCH.d, BENCH.x, benchZ, 0.75);
    // a stool, pushed in at the left end
    {
      const st = add(new THREE.Group(), BENCH.x - 1.15, 0, benchZ + 0.62);
      ground(0.42, 0.42, BENCH.x - 1.15, benchZ + 0.62, 0.6);
      const seat = add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.165, 0.06, 40), lit(-1, { color: 0x0d0e10, roughness: 0.55 })), 0, 0.62, 0, st);
      seat.castShadow = true;
      rod(0.022, 0.5, alu, 0, 0.35, 0, "y", st);
      const foot = add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), alu), 0, 0.02, 0, st);
      foot.scale.y = 0.42; foot.castShadow = true;
    }
    box(BENCH.w, 0.045, BENCH.d, top, BENCH.x, topY - 0.0225, benchZ);
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) box(0.09, topY - 0.045, 0.09, pine, BENCH.x + sx * (BENCH.w / 2 - 0.1), (topY - 0.045) / 2, benchZ + sz * (BENCH.d / 2 - 0.08));
    for (const sz of [-1, 1]) { box(BENCH.w - 0.1, 0.09, 0.04, pine, BENCH.x, topY - 0.09, benchZ + sz * (BENCH.d / 2 - 0.045)); box(BENCH.w - 0.1, 0.09, 0.04, pine, BENCH.x, 0.26, benchZ + sz * (BENCH.d / 2 - 0.045)); }
    box(BENCH.w - 0.12, 0.022, BENCH.d - 0.12, pine, BENCH.x, 0.316, benchZ);
    // filament on the lower shelf
    [0x4b9cd3, 0xf2f3f1, 0x15171a, 0xf2a93b, 0x2f9e55, 0xc0392b, 0xf2f3f1, 0x4b9cd3, 0x6a3fa0].forEach((color, i) => {
      const x = BENCH.x - 1.28 + i * 0.105, spool = add(new THREE.Group(), x, 0.427, benchZ - 0.02);
      const core = add(new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.062, 40), lit(-1, { color, roughness: 0.55 })), 0, 0, 0, spool);
      core.rotation.z = Math.PI / 2; core.castShadow = true;
      for (const s of [-1, 1]) { const f = add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.004, 40), lit(-1, { color: 0x202327, roughness: 0.4, transparent: true, opacity: 0.85 })), s * 0.034, 0, 0, spool); f.rotation.z = Math.PI / 2; }
    });
    // a 3D printer: enclosed, glass door, blue plate, spool box on top
    const printer = add(new THREE.Group(), BENCH.x - 1.12, topY, benchZ - 0.05);
    const shell = lit(-1, { color: 0x24272c, roughness: 0.5, metalness: 0.3 }), smoked = new THREE.MeshPhysicalMaterial({ color: 0x0c1014, roughness: 0.08, transparent: true, opacity: 0.55 });
    for (const [w, h, d, x, y, z] of [[0.4, 0.03, 0.4, 0, 0.015, 0], [0.4, 0.03, 0.4, 0, 0.445, 0], [0.03, 0.4, 0.4, -0.185, 0.23, 0], [0.03, 0.4, 0.4, 0.185, 0.23, 0], [0.4, 0.4, 0.02, 0, 0.23, -0.19]]) box(w, h, d, shell, x, y, z, printer);
    sheet(0.34, 0.4, smoked, 0, 0.23, 0.2, printer);
    box(0.26, 0.008, 0.26, lit(-1, { color: 0x2f7fd0, roughness: 0.6 }), 0, 0.12, 0, printer);
    box(0.3, 0.02, 0.03, alu, 0, 0.36, 0.02, printer); box(0.05, 0.05, 0.05, shell, 0.04, 0.335, 0.02, printer);
    box(0.38, 0.19, 0.3, lit(-1, { color: 0x30343a, roughness: 0.45 }), 0, 0.56, -0.03, printer);
    sheet(0.34, 0.13, smoked, 0, 0.57, 0.122, printer);
    [0xf2a93b, 0xf2f3f1, 0x4b9cd3, 0x15171a].forEach((color, i) => { const s = add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 32), lit(-1, { color, roughness: 0.5 })), -0.126 + i * 0.084, 0.57, -0.03, printer); s.rotation.z = Math.PI / 2; });
    // the pegboard, with hand tools on it
    const pegs = drawn(64, 64, (c) => { c.fillStyle = "#ffffff"; c.fillRect(0, 0, 64, 64); c.fillStyle = "#3a3a3a"; c.beginPath(); c.arc(32, 32, 6.5, 0, 7); c.fill(); });
    pegs.wrapS = pegs.wrapT = THREE.RepeatWrapping; pegs.repeat.set(58, 32);
    box(1.46, 0.8, 0.014, lit(ZONE.tool, { color: 0x1b1d21, roughness: 0.5, metalness: 0.4, map: pegs }), BENCH.x - 0.72, 1.62, WALL + 0.022);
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
  const stand = (name: string, x: number, y: number, z: number, turn = 0, done?: (o: THREE.Object3D) => void) => load(name, (o, size, centre) => {
    const pivot = add(new THREE.Group(), x, y, z);
    pivot.rotation.y = turn;
    o.position.set(-centre.x, -(centre.y - size.y / 2), -centre.z);
    pivot.add(o);
    done?.(pivot);
  });
  hang("combination_wrench", BENCH.x - 1.28, 1.72);
  hang("ratchet_wrench", BENCH.x - 1.12, 1.76, 0, true);
  hang("pliers", BENCH.x - 0.94, 1.8, 0, true);
  hang("tongue_groove_pliers", BENCH.x - 0.76, 1.76, 0, true);
  hang("screwdrivers_02", BENCH.x - 0.52, 1.74);
  hang("measuring_tape_01", BENCH.x - 0.2, 1.84, 0.05);
  stand("Drill_01", BENCH.x - 0.46, topY, benchZ + 0.08, 0.5);
  stand("circuit_board", BENCH.x - 0.02, topY, benchZ + 0.05, -0.25, (p) => p.scale.setScalar(0.8));
  stand("desk_lamp_arm_01", BENCH.x - 0.72, topY, benchZ - 0.22, 2.3, (p) => p.scale.setScalar(0.52));

  /* ---------- the tool, on the wall screen over the bench ---------- */
  const Z2: V3 = [0.85, 1.74, 0];
  const screenMat = glow(ZONE.tool, { color: 0x15181c });
  {
    const W = 1.24, H = 0.7;
    spill(ZONE.tool, W, H, Z2[0], Z2[1], WALL + 0.006);
    box(W + 0.03, H + 0.03, 0.035, steel, Z2[0], Z2[1], WALL + 0.045);
    sheet(W, H, screenMat, Z2[0], Z2[1], WALL + 0.064);
    sheet(W, H, glass, Z2[0], Z2[1], WALL + 0.066);
    image(data.screen, (t) => {
      const img = t.image as { width: number; height: number };
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.repeat.set(1, (img.width * (H / W)) / img.height); // one screen's worth of a long page
      t.offset.set(0, 1 - t.repeat.y);
      screenMat.map = t; screenMat.needsUpdate = true; rebase(screenMat, 0xffffff);
    });
  }

  /* ---------- selected work, on the standing display ---------- */
  const Z3: V3 = [2.55, 1.02, 0];
  const slideMat = glow(ZONE.work, { color: 0x15181c }), slides: THREE.Texture[] = [], captions: THREE.Texture[] = [];
  const captionMat = glow(ZONE.work, { transparent: true });
  {
    ground(0.7, 0.5, Z3[0], WALL + 0.44);
    const k = add(new THREE.Group(), Z3[0], 0, WALL + 0.42);
    k.rotation.y = -0.12;
    const white = lit(ZONE.work, { color: 0xeef1f3, roughness: 0.35 });
    box(0.66, 0.03, 0.42, white, 0, 0.015, 0, k);
    box(0.62, 1.74, 0.07, white, 0, 0.9, 0, k);
    sheet(0.56, 1.04, lit(ZONE.work, { color: 0x06080a, roughness: 0.15 }), 0, 1.2, 0.0355, k);
    sheet(0.52, 0.78, slideMat, 0, 1.3, 0.037, k);
    sheet(0.52, 0.14, captionMat, 0, 0.82, 0.037, k);
    sheet(0.56, 1.04, glass, 0, 1.2, 0.039, k);
    data.work.forEach((w, i) => {
      image(w.src, (t) => { cover(t, 0.52 / 0.78); slides[i] = t; if (i === 0) { slideMat.map = t; slideMat.needsUpdate = true; rebase(slideMat, 0xffffff); } });
      captions[i] = drawn(520, 140, (c) => { c.clearRect(0, 0, 520, 140); c.fillStyle = "#ffffff"; c.font = `600 44px ${data.font}`; c.fillText(w.title, 6, 62); c.fillStyle = "#9aa3ad"; c.font = `28px ${data.font}`; c.fillText(`${i + 1} of ${data.work.length}`, 6, 112); });
    });
    captionMat.map = captions[0];
  }

  /* ---------- photos: a grid of framed prints ---------- */
  const Z4: V3 = [9.85, 1.64, 0];
  data.photos.slice(0, 8).forEach((src, i) => {
    const pic = glow(ZONE.photos, { color: 0x2a2e33 });
    image(src, (t) => { cover(t, 1); pic.map = t; pic.needsUpdate = true; rebase(pic, 0xffffff); });
    framed(ZONE.photos, 0.4, 0.4, 0.035, pic, Z4[0] + ((i % 4) - 1.5) * 0.48, Z4[1] + (i < 4 ? 0.24 : -0.24));
  });

  /* ---------- affiliations: stickers on the tool cabinet ---------- */
  const Z5: V3 = [11.85, 0.98, 0];
  {
    ground(1.05, 0.56, Z5[0], WALL + 0.32);
    const cab = add(new THREE.Group(), Z5[0], 0, WALL + 0.3);
    const body = lit(ZONE.orgs, { color: 0x17191c, roughness: 0.4, metalness: 0.55 });
    box(1.0, 0.86, 0.5, body, 0, 0.5, 0, cab);
    box(1.02, 0.03, 0.52, lit(ZONE.orgs, { color: 0x2a2d32, roughness: 0.6 }), 0, 0.945, 0, cab);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(0.03, 0.05, steel, sx * 0.42, 0.035, sz * 0.18, "y", cab);
    const front = lit(ZONE.orgs, { color: 0x1d2024, roughness: 0.35, metalness: 0.6 });
    [0.79, 0.57, 0.31].forEach((y, i) => {
      const h = i < 2 ? 0.2 : 0.3;
      box(0.96, h, 0.012, front, 0, y, 0.256, cab);
      box(0.96, 0.014, 0.022, alu, 0, y + h / 2 - 0.007, 0.266, cab); // a lip pull along the top edge
    });
    // one sticker a logo, two rows of four across the upper drawers
    data.logos.slice(0, 8).forEach((src, i) => {
      const m = glow(ZONE.orgs, { color: 0x2a2e33 });
      const img = new Image();
      img.onload = () => {
        m.map = drawn(420, 250, (c) => {
          c.fillStyle = "#ffffff"; c.beginPath(); c.roundRect(0, 0, 420, 250, 26); c.fill();
          const s = Math.min(350 / img.width, 180 / img.height);
          c.drawImage(img, 210 - (img.width * s) / 2, 125 - (img.height * s) / 2, img.width * s, img.height * s);
        });
        m.transparent = true; m.needsUpdate = true; rebase(m, 0xffffff); refresh();
      };
      img.src = src;
      const st = sheet(0.2, 0.119, m, ((i % 4) - 1.5) * 0.228, i < 4 ? 0.775 : 0.56, 0.2635, cab);
      st.rotation.z = [0.03, -0.02, 0.015, -0.035, -0.02, 0.03, -0.012, 0.02][i];
    });
    stand("metal_tool_chest", Z5[0], 0.96, WALL + 0.3, 0);
  }

  /* ---------- presentations, pinned to the whiteboard ---------- */
  const Z6: V3 = [13.65, 1.56, 0];
  {
    const W = 1.66, H = 0.62, b = add(new THREE.Group(), Z6[0], Z6[1], WALL + 0.02);
    shadow(W, H, Z6[0], Z6[1]);
    box(W + 0.05, H + 0.05, 0.02, alu, 0, 0, 0, b);
    sheet(W, H, lit(ZONE.talks, { color: 0xf7f8f9, roughness: 0.22 }), 0, 0, 0.011, b);
    box(W * 0.6, 0.02, 0.06, alu, 0, -H / 2 - 0.02, 0.03, b);
    const magnet = lit(ZONE.talks, { color: ACCENT, roughness: 0.4 });
    data.talks.slice(0, 3).forEach((t, i) => {
      const card = drawn(560, 400, (c) => {
        c.fillStyle = "#ffffff"; c.fillRect(0, 0, 560, 400);
        c.fillStyle = "#1b6aa0"; c.font = `600 28px ${data.font}`; c.fillText(t.date, 36, 64);
        c.fillStyle = "#14181c"; c.font = `600 40px ${data.font}`; wrap(c, t.title, 36, 132, 490, 50, 5);
      });
      const x = (i - 1) * 0.51, y = [0.0, -0.02, 0.01][i], s = sheet(0.44, 0.314, glow(ZONE.talks, { map: card }), x, y, 0.014, b);
      s.rotation.z = [-0.02, 0.012, 0.025][i];
      rod(0.016, 0.008, magnet, x, y + 0.13, 0.02, "z", b);
    });
  }

  /* ---------- a lamp over each zone, off until the camera arrives ---------- */
  /* how wide and tall each display is, so the camera can stand far enough back to fit it:
     beside the card on a wide screen (the card takes the left third), above it on a tall one */
  const zones = ([[Z2, 1.3, 0.75], [Z3, 0.7, 1.8], [Z0, 2.3, 0.7], [Z1, 2.0, 1.05], [Z4, 1.9, 0.95], [Z5, 1.05, 1.5], [Z6, 1.7, 0.7]] as [V3, number, number][]).map(([at, span, rise]) => ({
    at,
    d: Math.max(2.3, (span + 0.25) / 0.655, (rise + 0.55) / 0.65),
    dTall: Math.max(span / 0.27, rise / 0.22), // on a phone the display gets the top third; the card has the rest
  }));
  const lamps = zones.map(({ at }) => {
    const lamp = new THREE.SpotLight(0xfff4e2, 0, 7, 0.5, 0.8, 1.1);
    lamp.position.set(at[0], CEILING - 0.1, WALL + 1.9);
    lamp.target.position.set(at[0], at[1] - 0.1, WALL);
    room.add(lamp, lamp.target);
    return lamp;
  });
  const stops: GarageStop[] = zones.map(({ at, d, dTall }) => ({
    wide: [[at[0] - 0.11 * d, at[1] - 0.02, WALL + d], [at[0] - 0.192 * d, at[1], WALL]],
    tall: [[at[0], at[1] - 0.1, WALL + dTall], [at[0], at[1] - 0.135 * dTall, WALL]],
  }));
  stops.push({ wide: [[2.0, 1.85, 8.6], [-0.1, 1.2, WALL]], tall: [[0.6, 2.0, 15.5], [0.6, -0.1, WALL]] });

  let isLight = light, lastAt = -9, lastTime = 0, lastHush = 0, slide = 0;
  function refresh() { update(lastAt, lastTime, lastHush); }
  function update(where: number, time: number, hush = 0) {
    lastAt = where; lastTime = time; lastHush = hush;
    const quiet = 1 - 0.93 * hush;
    // a zone is fully lit while the camera is at it, and all of them are when the whole room is shown
    const all = Math.min(1, Math.max(0, (where - (zones.length - 0.55)) / 0.4));
    const here = zones.map((_, i) => Math.max(1 - Math.min(1, Math.max(0, (Math.abs(where - i) - 0.3) / 0.45)), all));
    const any = Math.max(...here);
    for (const { m, zone, base, glow: unlit } of tones) {
      const on = zone < 0 ? any : here[zone];
      // with the lights on everything shows; with them off a zone waits in the dark until the camera reaches it
      const low = isLight ? 1 : unlit ? 0.02 : 0.2;
      m.color.setHex(base).multiplyScalar((low + (1 - low) * on) * quiet);
    }
    lamps.forEach((lamp, i) => { lamp.intensity = (isLight ? 4 : 9 * here[i]) * quiet; });
    tube.color.setScalar(quiet);
    halo.opacity = (isLight ? 0.08 : 0.2) * quiet; bloom.opacity = (isLight ? 0.25 : 0.5) * quiet; // on pale paint the glow needs far less
    // the page on the screen scrolls slowly down and back while you are in front of it
    if (screenMat.map) { const t = screenMat.map, span = 1 - t.repeat.y; t.offset.y = span * (1 - 0.45 * (0.5 - 0.5 * Math.cos(time * 0.08))); }
    // the standing display moves on to the next project every few seconds
    const n = slides.length ? Math.floor(time / 4.5) % data.work.length : 0;
    if (n !== slide && slides[n]) { slide = n; slideMat.map = slides[n]; captionMat.map = captions[n]; slideMat.needsUpdate = captionMat.needsUpdate = true; }
  }
  const setTheme = (l: boolean) => {
    isLight = l;
    paint.color.set(l ? 0xc9cdd2 : 0x23262b);
    wallMat.color.set(l ? 0x0d0d0f : 0x09090a);  // black, as the real mats are
    floorMat.color.set(l ? 0x111113 : 0x0b0b0c);
    refresh();
  };
  setTheme(light);

  return { stops, update, setTheme };
}
