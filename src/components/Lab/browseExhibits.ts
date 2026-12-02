import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EXHIBIT_ITEMS, type BrowseSection } from "./exhibitItems";

type Controls = {
  lit: (p: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial;
  glow: (p?: THREE.MeshBasicMaterialParameters) => THREE.MeshBasicMaterial;
  drawn: (w: number, h: number, draw: (context: CanvasRenderingContext2D) => void) => THREE.CanvasTexture;
};
type Target = { index: number; corners: THREE.Vector3[] };
type Layout = { group: THREE.Group; targets: Target[]; accents: THREE.MeshStandardMaterial[] };

export function buildBrowseExhibits(researchRoot: THREE.Group, speakingRoot: THREE.Group, { lit, glow, drawn }: Controls) {
  const layouts = { research: [] as Layout[], speaking: [] as Layout[] };
  const mode: Record<BrowseSection, number> = { research: 0, speaking: 0 };
  const picked: Record<BrowseSection, number> = { research: -1, speaking: -1 };
  const graphite = lit({ color: 0x242c33, roughness: 0.52, metalness: 0.46 });
  const aluminum = lit({ color: 0xacbac6, roughness: 0.41, metalness: 0.71 });
  const oak = lit({ color: 0xcbae86, roughness: 0.63 });
  const paper = lit({ color: 0xe2e6e5, roughness: 0.9 });
  const rubber = lit({ color: 0x161b21, roughness: 0.89 });
  const ice = glow({ color: 0x91d9ff });
  const white = glow({ color: 0xe1f3ff });
  const across = [-0.88, -0.295, 0.295, 0.88];

  function at<T extends THREE.Object3D>(parent: THREE.Object3D, child: T, x: number, y: number, z: number) {
    child.position.set(x, y, z);
    parent.add(child);
    return child;
  }
  function box(parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, r = 0) {
    const geometry = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
    const object = at(parent, new THREE.Mesh(geometry, material), x, y, z);
    object.castShadow = object.receiveShadow = true;
    return object;
  }
  function plane(parent: THREE.Object3D, width: number, height: number, material: THREE.Material, x: number, y: number, z: number) {
    return at(parent, new THREE.Mesh(new THREE.PlaneGeometry(width, height), material), x, y, z);
  }
  function cylinder(parent: THREE.Object3D, radius: number, height: number, material: THREE.Material, x: number, y: number, z: number) {
    const mesh = at(parent, new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 64), material), x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  function addLayout(section: BrowseSection) {
    const group = new THREE.Group();
    (section === "research" ? researchRoot : speakingRoot).add(group);
    const layout: Layout = { group, targets: [], accents: [] };
    layouts[section].push(layout);
    group.visible = layouts[section].length === 1;
    return layout;
  }
  function tag(layout: Layout, index: number, parent: THREE.Object3D, width: number, height: number, z: number, label: string) {
    const mat = lit({
      roughness: 0.79, emissive: 0x3e94bd, emissiveIntensity: 0,
      map: drawn(512, 96, (c) => {
        c.fillStyle = "#dfe9ef";
        c.fillRect(0, 0, 512, 96);
        c.fillStyle = "#354f64";
        c.fillRect(0, 0, 10, 96);
        c.fillStyle = "#172633";
        c.font = "700 44px system-ui";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(label, 261, 49, 472);
      }),
    });
    layout.accents[index] = mat;
    plane(parent, width, height, mat, 0, 0, z);
  }
  function target(layout: Layout, index: number, parent: THREE.Object3D, width: number, bottom: number, top: number, depth: number) {
    const corners = [-1, 1].flatMap((side) => [bottom, top].map((y) =>
      parent.localToWorld(new THREE.Vector3(side * width / 2, y, depth)),
    ));
    layout.targets.push({ index, corners });
  }

  const paperTextures = EXHIBIT_ITEMS.research.map((item) => drawn(420, 570, (c) => {
    c.fillStyle = "#f7f5ed";
    c.fillRect(0, 0, 420, 570);
    c.fillStyle = "#30556a";
    c.fillRect(31, 35, 31, 7);
    c.font = "600 18px system-ui";
    c.fillText(item.category.split(" · ")[0], 32, 75, 348);
    c.font = "700 33px Georgia, serif";
    c.fillStyle = "#182630";
    let line = "";
    let y = 131;
    for (const word of item.title.split(" ")) {
      const next = line ? line + " " + word : word;
      if (line && c.measureText(next).width > 350) {
        c.fillText(line, 32, y);
        y += 38;
        line = word;
      } else line = next;
    }
    if (line) c.fillText(line, 32, y);
    for (let i = 0; i < 7; i++) {
      c.fillStyle = "#545a61";
      c.fillRect(32, y + 38 + i * 12, 340 - (i % 4) * 17, 2);
    }
    c.fillStyle = "#30556a";
    c.font = "600 19px system-ui";
    c.fillText(item.category.split(" · ")[1], 32, 522, 350);
  }));

  const frames = addLayout("research");
  EXHIBIT_ITEMS.research.forEach((item, i) => {
    const frame = at(frames.group, new THREE.Group(), across[i], 1.59, 0.035);
    box(frame, 0.531, 0.82, 0.058, graphite, 0, 0.035, -0.013, 0.004);
    box(frame, 0.472, 0.666, 0.008, paper, 0, 0.095, 0.023);
    plane(frame, 0.429, 0.61, lit({ map: paperTextures[i], roughness: 0.64 }), 0, 0.095, 0.03);
    const label = at(frame, new THREE.Group(), 0, -0.32, 0.026);
    tag(frames, i, label, 0.469, 0.078, 0.008, item.label);
    target(frames, i, frame, 0.53, -0.378, 0.443, 0.033);
  });

  const archive = addLayout("research");
  const desk = archive.group;
  box(desk, 2.38, 0.083, 0.62, oak, 0, 1.015, 0.405, 0.01);
  box(desk, 2.33, 0.14, 0.445, graphite, 0, 0.921, 0.396, 0.006);
  for (const x of [-1.032, 1.032]) {
    for (const z of [0.177, 0.646]) box(desk, 0.043, 0.907, 0.043, aluminum, x, 0.455, z, 0.004);
    box(desk, 0.047, 0.039, 0.503, graphite, x, 0.125, 0.402);
  }
  box(desk, 2.11, 0.027, 0.045, white, 0, 1.062, 0.71, 0.005);
  const tilted = at(desk, new THREE.Group(), 0, 1.246, 0.422);
  tilted.rotation.x = -0.69;
  box(tilted, 2.36, 0.674, 0.054, graphite, 0, 0, -0.026, 0.007);
  EXHIBIT_ITEMS.research.forEach((item, i) => {
    const binder = at(tilted, new THREE.Group(), across[i] * 0.97, 0.035, 0.013);
    box(binder, 0.509, 0.537, 0.026, paper, 0, 0, 0, 0.004);
    plane(binder, 0.379, 0.502, glow({ map: paperTextures[i] }), 0, 0, 0.018);
    box(binder, 0.015, 0.54, 0.022, graphite, -0.251, 0, 0.018);
    const label = at(binder, new THREE.Group(), 0, -0.300, 0.005);
    tag(archive, i, label, 0.496, 0.066, 0.012, item.label);
    target(archive, i, binder, 0.517, -0.346, 0.269, 0.021);
  });

  const loader = new THREE.TextureLoader();
  const photos = EXHIBIT_ITEMS.speaking.map((item) => {
    const texture = loader.load(item.photo!);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  });
  const stage = addLayout("speaking");
  const platform = at(stage.group, new THREE.Group(), 0, 0, 0.94);
  cylinder(platform, 0.93, 0.157, graphite, 0, 0.079, 0);
  cylinder(platform, 0.896, 0.012, rubber, 0, 0.164, 0);
  cylinder(platform, 0.278, 0.028, aluminum, 0, 0.185, 0);
  for (const radius of [0.29, 0.68, 0.91]) {
    const ring = at(platform, new THREE.Mesh(new THREE.TorusGeometry(radius, radius === 0.91 ? 0.008 : 0.004, 8, 72), ice), 0, 0.177, 0);
    ring.rotation.x = Math.PI / 2;
  }
  for (let n = 0; n < 24; n++) {
    const angle = n * Math.PI / 12;
    const mark = box(platform, 0.011, 0.003, 0.039, ice, Math.sin(angle) * 0.793, 0.177, Math.cos(angle) * 0.793);
    mark.rotation.y = angle;
  }
  const hologram = at(platform, new THREE.Group(), 0, 1.35, 0.083);
  const floating = new THREE.MeshBasicMaterial({ map: photos[0], color: 0xd1ecff, toneMapped: false, transparent: true, depthWrite: false });
  plane(hologram, 1.65, 0.928, floating, 0, 0, 0).renderOrder = 2;
  for (const y of [-0.474, 0.474]) box(hologram, 1.676, 0.009, 0.007, ice, 0, y, 0);
  for (const x of [-0.838, 0.838]) box(hologram, 0.009, 0.95, 0.007, ice, x, 0, 0);
  const line = plane(hologram, 1.643, 0.014,
    new THREE.MeshBasicMaterial({ color: 0xb8e6ff, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending }),
    0, 0, 0.004);
  line.renderOrder = 3;
  const beams = new THREE.MeshBasicMaterial({ color: 0x71bcff, transparent: true, opacity: 0.046, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  at(platform, new THREE.Mesh(new THREE.CylinderGeometry(0.73, 0.18, 1.35, 40, 1, true), beams), 0, 0.865, 0);

  const projection = addLayout("speaking");
  const projected = glow({ map: photos[0] });
  plane(projection.group, 2.13, 1.198, projected, 0, 1.58, 0.226);

  for (const [layout, z, y] of [[stage, 1.67, 0.52], [projection, 0.27, 0.755]] as const) {
    EXHIBIT_ITEMS.speaking.forEach((item, i) => {
      const trim = at(layout.group, new THREE.Group(), across[i], y, z);
      if (layout === stage) {
        trim.position.z -= Math.abs(across[i]) * 0.15;
        cylinder(layout.group, 0.076, 0.021, aluminum, across[i], 0.01, trim.position.z);
        cylinder(layout.group, 0.013, 0.493, graphite, across[i], 0.259, trim.position.z);
      }
      box(trim, 0.52, 0.119, 0.031, graphite, 0, 0, 0, 0.008);
      tag(layout, i, trim, 0.461, 0.081, 0.02, item.label);
      target(layout, i, trim, 0.51, -0.17, 0.17, 0.022);
    });
  }

  const posters = addLayout("speaking");
  EXHIBIT_ITEMS.speaking.forEach((item, i) => {
    const display = at(posters.group, new THREE.Group(), across[i], 1.42, 0.54 + (i % 2) * 0.08);
    display.rotation.y = (i - 1.5) * -0.105;
    box(display, 0.525, 0.855, 0.041, graphite, 0, 0, 0, 0.008);
    box(display, 0.477, 0.787, 0.009, paper, 0, 0.01, 0.026);
    plane(display, 0.452, 0.254, glow({ map: photos[i] }), 0, 0.166, 0.034);
    const label = at(display, new THREE.Group(), 0, -0.052, 0.03);
    tag(posters, i, label, 0.451, 0.08, 0.008, item.label);
    const venue = drawn(380, 150, (c) => {
      c.fillStyle = "#dfe6ea"; c.fillRect(0, 0, 380, 150);
      c.fillStyle = "#364f65"; c.fillRect(17, 25, 54, 5);
      c.fillStyle = "#1c2c3b"; c.font = "600 23px system-ui";
      item.category.split(" · ").forEach((word, row) => c.fillText(word, 17, 67 + row * 38, 345));
    });
    plane(display, 0.446, 0.175, lit({ map: venue, roughness: 0.76 }), 0, -0.235, 0.035);
    box(display, 0.034, 0.973, 0.035, aluminum, 0, -0.901, -0.008);
    box(display, 0.419, 0.034, 0.376, graphite, 0, -1.402, 0.047, 0.006);
    target(posters, i, display, 0.52, -0.42, 0.421, 0.039);
  });

  let reveal = 0;
  function setLayout(section: BrowseSection, index: number) {
    mode[section] = index;
    layouts[section].forEach((layout, i) => { layout.group.visible = i === index; });
    if (section === "speaking" && index === 0) reveal = 0;
  }
  function select(section: BrowseSection, index: number) {
    if (picked[section] === index) return;
    picked[section] = index;
    for (const layout of layouts[section]) {
      layout.accents.forEach((mat, i) => { mat.emissiveIntensity = i === index ? 0.36 : 0; });
    }
    if (section === "speaking") {
      floating.map = projected.map = photos[Math.max(0, index)];
      reveal = 0;
    }
  }
  function update(time: number, elapsed: number, reducedMotion: boolean) {
    if (mode.speaking !== 0) return;
    reveal = reducedMotion ? 1 : Math.min(1, reveal + elapsed * 3.2);
    const progress = THREE.MathUtils.smoothstep(reveal, 0, 1);
    hologram.position.y = 1.35 - (1 - progress) * 0.21 + (reducedMotion ? 0 : Math.sin(time * 1.8) * 0.021);
    hologram.scale.y = 0.82 + progress * 0.18;
    floating.opacity = 0.52 + 0.43 * progress;
    line.visible = !reducedMotion;
    line.position.y = ((time * 0.57) % 1 - 0.5) * 0.9;
  }

  return {
    setLayout,
    select,
    update,
    getTargets: (section: BrowseSection) => layouts[section][mode[section]].targets,
  };
}
