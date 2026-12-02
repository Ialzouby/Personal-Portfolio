import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { ShelfProject } from "./projects";

type Materials = {
  lit: (parameters: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial;
  glow: (parameters?: THREE.MeshBasicMaterialParameters) => THREE.MeshBasicMaterial;
  drawn: (width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) => THREE.CanvasTexture;
};

export const PROJECT_SHELF_HEIGHTS = [1.69, 0.92];

export function buildProjectShelf(rack: THREE.Group, { lit, glow, drawn }: Materials) {
  const aluminum = lit({ color: 0xb9c3cb, metalness: 0.65, roughness: 0.36 });
  const dark = lit({ color: 0x191e24, metalness: 0.21, roughness: 0.46 });
  const brass = lit({ color: 0xab7939, metalness: 0.58, roughness: 0.42 });
  const print = lit({ color: 0xe2caa7, roughness: 0.65 });
  const porcelain = lit({ color: 0xe1e7e9, roughness: 0.34 });
  const enamel = lit({ color: 0xaa3934, roughness: 0.43 });
  const blue = lit({ color: 0x1d6188, metalness: 0.27, roughness: 0.44 });
  const rubber = lit({ color: 0x101319, roughness: 0.83 });
  const board = lit({ color: 0x275d4c, metalness: 0.2, roughness: 0.59 });
  const signal = glow({ color: 0x8bdef2 });
  const carbon = lit({
    map: drawn(64, 64, (context) => {
      context.fillStyle = "#272b31";
      context.fillRect(0, 0, 64, 64);
      for (let row = 0; row < 8; row++) {
        for (let column = 0; column < 8; column++) {
          context.fillStyle = (row + column) % 2 ? "#15191e" : "#343a40";
          context.fillRect(column * 8, row * 8, 7, 7);
          context.fillStyle = "#50565a";
          context.fillRect(column * 8, row * 8, 6, 1);
        }
      }
    }),
    roughness: 0.61,
    metalness: 0.24,
  });

  function mesh(group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(x, y, z);
    object.castShadow = object.receiveShadow = true;
    group.add(object);
    return object;
  }
  function box(group: THREE.Group, w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, radius = 0) {
    const geometry = radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new THREE.BoxGeometry(w, h, d);
    return mesh(group, geometry, material, x, y, z);
  }
  function sphere(group: THREE.Group, w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) {
    const object = mesh(group, new THREE.SphereGeometry(1, 20, 12), material, x, y, z);
    object.scale.set(w / 2, h / 2, d / 2);
    return object;
  }
  function cylinder(group: THREE.Group, r: number, length: number, material: THREE.Material, x: number, y: number, z: number) {
    return mesh(group, new THREE.CylinderGeometry(r, r, length, 16), material, x, y, z);
  }
  function line(group: THREE.Group, points: [number, number, number][], thickness: number, material: THREE.Material) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    mesh(group, new THREE.TubeGeometry(curve, 22, thickness, 7, false), material, 0, 0, 0);
  }

  function head(group: THREE.Group, humanoid: boolean) {
    const model = new THREE.Group();
    model.rotation.y = -0.17;
    group.add(model);
    const base = humanoid ? 0.12 : 0;
    box(model, 0.36, 0.032, 0.23, dark, 0, 0.016, 0, 0.011);
    if (humanoid) {
      box(model, 0.34, 0.17, 0.17, porcelain, 0, 0.135, 0, 0.029);
      box(model, 0.19, 0.049, 0.011, blue, 0, 0.145, 0.089, 0.008);
      for (const x of [-0.184, 0.184]) sphere(model, 0.091, 0.104, 0.145, porcelain, x, 0.171, -0.013);
    }
    cylinder(model, 0.038, 0.09, aluminum, 0, base + 0.065, 0);
    const skull = new THREE.Group();
    skull.position.y = base + 0.083;
    skull.scale.setScalar(humanoid ? 0.8 : 1);
    model.add(skull);
    sphere(skull, 0.242, 0.284, 0.199, humanoid ? porcelain : dark, 0, 0.156, -0.039);
    if (!humanoid) {
      line(skull, [[-0.113, 0.099, 0.012], [-0.115, 0.209, 0.039], [-0.073, 0.273, 0.047], [0, 0.291, 0.019], [0.078, 0.265, 0.049], [0.117, 0.195, 0.04], [0.105, 0.105, 0.02]], 0.009, print);
      for (const x of [-0.1, 0.101]) {
        box(skull, 0.035, 0.069, 0.047, brass, x, 0.172, 0.067, 0.004);
        line(skull, [[x, 0.139, 0.072], [x * 0.74, 0.098, 0.098], [x * 0.58, 0.053, 0.113]], 0.006, print);
        line(skull, [[x, 0.213, 0.06], [x * 0.91, 0.252, 0.065], [x * 0.82, 0.272, 0]], 0.003, enamel);
      }
      box(skull, 0.028, 0.096, 0.035, print, 0, 0.172, 0.075, 0.008);
    }
    for (const x of [-0.054, 0.054]) {
      sphere(skull, 0.071, 0.058, 0.036, print, x, 0.165, 0.065);
      sphere(skull, 0.052, 0.048, 0.05, porcelain, x, 0.166, 0.088);
      sphere(skull, 0.023, 0.025, 0.012, blue, x, 0.167, 0.111);
      sphere(skull, 0.012, 0.014, 0.007, dark, x, 0.168, 0.116);
      if (!humanoid) box(skull, 0.064, 0.012, 0.013, print, x, 0.208, 0.095, 0.004);
    }
    if (humanoid) box(skull, 0.175, 0.045, 0.02, dark, 0, 0.171, 0.102, 0.01);
    box(skull, 0.125, 0.035, 0.066, humanoid ? porcelain : enamel, 0, 0.063, 0.069, 0.015);
    if (!humanoid) {
      for (let i = -4; i <= 4; i++) box(skull, 0.009, 0.017, 0.006, porcelain, i * 0.011, 0.075, 0.105, 0.002);
      line(skull, [[-0.02, 0.102, -0.091], [-0.04, 0.059, -0.048], [0.01, 0.029, 0.014], [0.09, -0.049, 0.04]], 0.006, blue);
    }
  }

  function drone(group: THREE.Group, waterproof: boolean) {
    const stand = cylinder(group, 0.19, 0.022, dark, 0, 0.011, 0);
    stand.scale.z = 0.72;
    cylinder(group, 0.019, 0.145, aluminum, 0, 0.09, 0);
    const quad = new THREE.Group();
    quad.position.set(0, 0.212, -0.012);
    quad.rotation.set(0.48, waterproof ? -0.17 : 0.15, 0.05);
    group.add(quad);
    box(quad, 0.135, 0.028, 0.172, carbon, 0, 0, 0, 0.007);
    box(quad, 0.099, 0.039, 0.14, waterproof ? blue : board, 0, 0.027, -0.017, 0.009);
    box(quad, 0.104, 0.025, 0.158, rubber, 0, 0.062, -0.017, 0.006);
    box(quad, 0.022, 0.029, 0.168, waterproof ? blue : enamel, 0, 0.063, -0.017);
    box(quad, 0.056, 0.047, 0.047, dark, 0, 0.024, 0.088, 0.008);
    sphere(quad, 0.03, 0.029, 0.023, waterproof ? porcelain : blue, 0, 0.028, 0.113);
    line(quad, [[0.027, 0.047, -0.087], [0.05, 0.065, -0.129], [0.058, 0.091, -0.135]], 0.006, enamel);
    for (const x of [-0.189, 0.189]) {
      for (const z of [-0.123, 0.123]) {
        const arm = box(quad, 0.046, 0.018, Math.hypot(x, z), carbon, x * 0.56, -0.003, z * 0.56, 0.005);
        arm.rotation.y = Math.atan2(x, z);
        cylinder(quad, 0.032, 0.033, waterproof ? aluminum : dark, x, 0.019, z);
        cylinder(quad, 0.025, 0.007, brass, x, 0.038, z);
        for (let i = 0; i < 3; i++) {
          const angle = i * Math.PI * 2 / 3 + (z < 0 ? 0.4 : 1.7);
          const blade = box(quad, 0.085, 0.007, 0.021, waterproof ? blue : enamel, x + Math.cos(angle) * 0.048, 0.047, z - Math.sin(angle) * 0.048, 0.003);
          blade.rotation.y = angle;
        }
        cylinder(quad, 0.013, 0.013, aluminum, x, 0.056, z);
      }
    }
  }

  function computer(group: THREE.Group, project: ShelfProject) {
    const console = new THREE.Group();
    console.rotation.y = 0.08;
    group.add(console);
    box(console, 0.22, 0.014, 0.14, aluminum, 0, 0.012, -0.037, 0.005);
    const stand = box(console, 0.085, 0.163, 0.025, aluminum, 0, 0.096, -0.067, 0.008);
    stand.rotation.x = -0.18;
    box(console, 0.56, 0.337, 0.036, aluminum, 0, 0.272, -0.028, 0.015);
    box(console, 0.537, 0.283, 0.012, dark, 0, 0.291, -0.006, 0.012);
    const screen = document.createElement("canvas");
    screen.width = 640;
    screen.height = 330;
    const context = screen.getContext("2d")!;
    const texture = new THREE.CanvasTexture(screen);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const drawScreen = (image?: HTMLImageElement) => {
      context.fillStyle = "#101820";
      context.fillRect(0, 0, 640, 330);
      context.fillStyle = "#dae7ed";
      context.fillRect(0, 0, 640, 32);
      for (const [i, color] of ["#c26c66", "#d4a254", "#77ac82"].entries()) {
        context.fillStyle = color;
        context.beginPath();
        context.arc(15 + i * 16, 16, 4, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = "#7bcafa";
      context.font = "600 21px system-ui";
      context.fillText(project.category, 26, 78);
      context.fillStyle = "#f2f7fa";
      context.font = "700 40px system-ui";
      context.fillText(project.title, 24, 135, 291);
      for (const [index, tag] of project.tags.entries()) {
        context.fillStyle = "#bfd1df";
        context.font = "500 22px system-ui";
        context.fillText(tag, 26, 191 + index * 37, 275);
      }
      if (image) {
        const scale = Math.min(294 / image.width, 220 / image.height);
        const w = image.width * scale, h = image.height * scale;
        context.drawImage(image, 473 - w / 2, 167 - h / 2, w, h);
      }
      texture.needsUpdate = true;
    };
    drawScreen();
    const image = new Image();
    image.onload = () => drawScreen(image);
    image.src = project.screen;
    const panel = mesh(console, new THREE.PlaneGeometry(0.515, 0.269), glow({ map: texture }), 0, 0.291, 0.001);
    panel.castShadow = false;
    sphere(console, 0.009, 0.009, 0.003, signal, 0, 0.425, 0.001);
    box(console, 0.24, 0.011, 0.062, porcelain, -0.055, 0.006, 0.11, 0.004);
    for (let row = 0; row < 3; row++) box(console, 0.197, 0.003, 0.007, aluminum, -0.055, 0.013, 0.093 + row * 0.014, 0.001);
    sphere(console, 0.041, 0.017, 0.064, porcelain, 0.135, 0.009, 0.106);
  }

  function servers(group: THREE.Group) {
    for (let row = 0; row < 4; row++) {
      const y = 0.047 + row * 0.067;
      box(group, 0.475, 0.059, 0.32, aluminum, 0, y, -0.04, 0.004);
      box(group, 0.45, 0.048, 0.016, dark, 0, y, 0.125, 0.006);
      for (let col = 0; col < 6; col++) box(group, 0.047, 0.024, 0.009, rubber, -0.152 + col * 0.052, y, 0.134, 0.002);
      sphere(group, 0.009, 0.009, 0.005, signal, 0.184, y, 0.139);
    }
  }

  function vintage(group: THREE.Group) {
    box(group, 0.316, 0.36, 0.279, print, 0, 0.18, -0.043, 0.027);
    box(group, 0.254, 0.206, 0.02, dark, 0, 0.226, 0.098, 0.018);
    box(group, 0.216, 0.163, 0.014, blue, 0, 0.228, 0.11, 0.014);
    box(group, 0.096, 0.01, 0.007, dark, 0.047, 0.083, 0.099, 0.002);
    box(group, 0.236, 0.022, 0.065, print, 0, 0.011, 0.161, 0.009);
  }

  const cache = new Map<string, { group: THREE.Group; tag: THREE.MeshStandardMaterial }>();
  let targets: { key: string; corners: THREE.Vector3[] }[] = [];
  let highlighted: string | null = null;

  function makeProject(project: ShelfProject) {
    const group = new THREE.Group();
    rack.add(group);
    if (project.model === "head" || project.model === "humanoid") head(group, project.model === "humanoid");
    else if (project.model === "race-drone" || project.model === "waterproof-drone") drone(group, project.model === "waterproof-drone");
    else if (project.model === "servers") servers(group);
    else if (project.model === "vintage") vintage(group);
    else computer(group, project);

    const plate = drawn(376, 75, (context) => {
      context.fillStyle = "#dbe6ec";
      context.fillRect(0, 0, 376, 75);
      context.fillStyle = "#274b63";
      context.fillRect(0, 0, 8, 75);
      context.fillStyle = "#142332";
      context.font = "700 36px system-ui";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(project.title, 190, 39, 330);
    });
    const tag = lit({ map: plate, roughness: 0.65, emissive: 0x5fbcff, emissiveIntensity: 0 });
    box(group, 0.64, 0.106, 0.015, aluminum, 0, -0.043, 0.259, 0.005);
    const label = mesh(group, new THREE.PlaneGeometry(0.61, 0.092), tag, 0, -0.043, 0.268);
    label.castShadow = false;
    for (const x of [-0.312, 0.312]) {
      const screw = cylinder(group, 0.0035, 0.002, dark, x, -0.042, 0.269);
      screw.rotation.x = Math.PI / 2;
    }
    const display = { group, tag };
    cache.set(project.key, display);
    return display;
  }

  function setHighlight(key: string | null) {
    const previous = highlighted && cache.get(highlighted);
    if (previous) previous.tag.emissiveIntensity = 0;
    const next = key && cache.get(key);
    if (next) next.tag.emissiveIntensity = 0.25;
    highlighted = key;
  }

  function setProjects(projects: ShelfProject[]) {
    setHighlight(null);
    for (const { group } of cache.values()) group.visible = false;
    targets = projects.map((project, index) => {
      const { group } = cache.get(project.key) ?? makeProject(project);
      group.position.set(((index % 3) - 1) * 0.88, PROJECT_SHELF_HEIGHTS[Math.floor(index / 3)] + 0.022, 0);
      group.visible = true;
      group.updateWorldMatrix(true, false);
      const corners: THREE.Vector3[] = [];
      for (const x of [-0.362, 0.362]) {
        for (const y of [-0.103, 0.46]) {
          for (const z of [-0.19, 0.274]) corners.push(group.localToWorld(new THREE.Vector3(x, y, z)));
        }
      }
      return { key: project.key, corners };
    });
  }

  return { setProjects, setHighlight, get targets() { return targets; } };
}
