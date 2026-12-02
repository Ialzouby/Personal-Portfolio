import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { workshopFinishes } from "./surfaces";

export function buildPrinter(finish: ReturnType<typeof workshopFinishes>) {
  const group = new THREE.Group();
  group.name = "Bambu Lab P2S with AMS 2 Pro";

  const metal = new THREE.MeshStandardMaterial({ ...finish.aluminum, color: 0x85898c, roughness: 0.55, metalness: 0.55 });
  const trim = new THREE.MeshStandardMaterial({ ...finish.plastic, color: 0x181c21, roughness: 0.58 });
  const interior = new THREE.MeshStandardMaterial({ ...finish.powderCoat, color: 0x33383c, roughness: 0.73 });
  const steel = new THREE.MeshStandardMaterial({ ...finish.aluminum, color: 0xb6bcc2, roughness: 0.37, metalness: 0.8 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x486072, transparent: true, opacity: 0.17, roughness: 0.16, metalness: 0.3, depthWrite: false, side: THREE.DoubleSide });
  const light = new THREE.MeshBasicMaterial({ color: 0xeaf5ff });
  const plate = new THREE.MeshStandardMaterial({ ...finish.powderCoat, map: finish.powderCoat.bumpMap, color: 0xa58650, roughness: 0.77, metalness: 0.32 });
  const filament = new THREE.MeshStandardMaterial({ ...finish.filament, color: 0xb7d7da, roughness: 0.65 });

  const block = (parent: THREE.Group, material: THREE.Material, size: [number, number, number], position: [number, number, number], radius = 0) => {
    const geometry = radius ? new RoundedBoxGeometry(...size, 2, radius) : new THREE.BoxGeometry(...size);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = !material.transparent;
    parent.add(mesh);
    return mesh;
  };

  // Shell and front fascia. The glass leaves the print chamber and toolhead visible.
  block(group, metal, [0.392, 0.048, 0.406], [0, 0.024, 0], 0.009);
  block(group, metal, [0.392, 0.061, 0.406], [0, 0.447, 0], 0.009);
  for (const side of [-1, 1]) {
    block(group, metal, [0.037, 0.41, 0.406], [side * 0.1775, 0.227, 0], 0.01);
    block(group, trim, [0.029, 0.008, 0.053], [side * 0.15, 0.004, 0.15], 0.004);
    block(group, trim, [0.029, 0.008, 0.053], [side * 0.15, 0.004, -0.15], 0.004);
  }
  block(group, interior, [0.342, 0.375, 0.018], [0, 0.227, -0.192]);
  for (let i = 0; i < 7; i++) {
    block(group, trim, [0.056, 0.003, 0.0015], [0.11, 0.285 + i * 0.009, -0.2035]);
  }

  const doorWidth = 0.334, doorHeight = 0.375, doorY = 0.235;
  const hinge = new THREE.Group(), door = new THREE.Group();
  hinge.position.set(-doorWidth / 2, 0, 0.204);
  door.position.x = doorWidth / 2;
  group.add(hinge);
  hinge.add(door);
  block(door, trim, [doorWidth, 0.018, 0.009], [0, doorY + doorHeight / 2 - 0.009, 0]);
  block(door, trim, [doorWidth, 0.018, 0.009], [0, doorY - doorHeight / 2 + 0.009, 0]);
  for (const side of [-1, 1]) {
    block(door, trim, [0.012, doorHeight, 0.009], [side * (doorWidth / 2 - 0.006), doorY, 0]);
  }
  const window = new THREE.Mesh(new THREE.PlaneGeometry(doorWidth - 0.024, doorHeight - 0.036), glass);
  window.position.set(0, doorY, 0.001);
  window.renderOrder = 2;
  door.add(window);
  block(door, trim, [0.014, 0.055, 0.014], [-0.151, 0.123, 0.004], 0.004);
  block(door, trim, [0.014, 0.055, 0.014], [-0.151, 0.346, 0.004], 0.004);
  block(door, steel, [0.046, 0.012, 0.012], [0.147, 0.236, 0.011], 0.005);
  for (const x of [-0.18, 0.18]) {
    for (const y of [0.035, 0.455]) {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.0016, 12), steel);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(x, y, 0.203);
      group.add(screw);
      block(group, trim, [0.003, 0.0008, 0.001], [x, y, 0.204]);
    }
  }

  // Rails, build plate, and a small printed bracket on the bed.
  for (const x of [-0.137, 0.137]) {
    block(group, steel, [0.008, 0.31, 0.008], [x, 0.226, -0.135]);
    block(group, trim, [0.016, 0.016, 0.306], [x, 0.37, 0]);
    block(group, light, [0.004, 0.005, 0.236], [x * 1.06, 0.402, 0.034]);
  }
  block(group, light, [0.265, 0.005, 0.006], [0, 0.406, 0.157]);
  const chamberLight = new THREE.PointLight(0xe5f3ff, 0.21, 0.46, 2);
  chamberLight.position.set(0, 0.387, 0.139);
  group.add(chamberLight);
  block(group, trim, [0.274, 0.012, 0.267], [0, 0.132, 0.014], 0.003);
  block(group, plate, [0.257, 0.004, 0.257], [0, 0.14, 0.014], 0.002);
  const sample = new THREE.Group();
  group.add(sample);
  block(sample, filament, [0.082, 0.009, 0.064], [0, 0.147, 0.044], 0.003);
  for (const x of [-0.033, 0.033]) {
    block(sample, filament, [0.014, 0.031, 0.057], [x, 0.166, 0.044], 0.003);
  }

  const gantry = new THREE.Group();
  gantry.position.set(0, 0.368, 0.034);
  group.add(gantry);
  for (const y of [0.008, -0.006]) block(gantry, steel, [0.282, 0.005, 0.006], [0, y, 0]);
  const head = new THREE.Group();
  gantry.add(head);
  block(head, interior, [0.062, 0.057, 0.05], [0, -0.014, 0.029], 0.006);
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.003, 24), trim);
  fan.rotation.x = Math.PI / 2;
  fan.position.set(0, -0.012, 0.055);
  head.add(fan);
  for (const y of [-0.022, -0.016, -0.01, -0.004]) block(head, interior, [0.023, 0.002, 0.0015], [0, y, 0.057]);
  block(head, steel, [0.01, 0.016, 0.012], [0, -0.049, 0.032], 0.002);

  const faceTexture = (width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext("2d")!);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false });
  };

  const screen = new THREE.Group();
  screen.position.set(-0.104, 0.455, 0.218);
  screen.rotation.x = -0.18;
  group.add(screen);
  block(screen, trim, [0.12, 0.074, 0.014], [0, 0, 0], 0.006);
  const display = faceTexture(256, 152, (c) => {
    c.fillStyle = "#121b24";
    c.fillRect(0, 0, 256, 152);
    c.fillStyle = "#d9edea";
    c.font = "600 27px system-ui";
    c.fillText("Printing", 20, 45);
    c.fillStyle = "#82cbb4";
    c.font = "18px system-ui";
    c.fillText("Robot bracket", 20, 81);
    c.fillStyle = "#344553";
    c.fillRect(20, 109, 216, 7);
    c.fillStyle = "#82cbb4";
    c.fillRect(20, 109, 143, 7);
  });
  const displayMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.108, 0.063), display);
  displayMesh.position.z = 0.0075;
  screen.add(displayMesh);
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.104, 0.025), faceTexture(300, 72, (c) => {
    c.fillStyle = "#23292c";
    c.font = "600 34px system-ui";
    c.fillText("Bambu Lab  P2S", 3, 47);
  }));
  mark.position.set(0.103, 0.449, 0.2033);
  group.add(mark);
  const sideMark = new THREE.Mesh(new THREE.PlaneGeometry(0.143, 0.033), faceTexture(320, 74, (c) => {
    c.fillStyle = "#272c2f";
    c.font = "600 40px system-ui";
    c.textAlign = "center";
    c.fillText("Bambu Lab", 160, 52);
  }));
  sideMark.rotation.y = Math.PI / 2;
  sideMark.position.set(0.1964, 0.223, 0.008);
  group.add(sideMark);

  // The AMS has four side-by-side spools under a curved smoked lid.
  const ams = new THREE.Group();
  ams.position.set(0, 0.478, -0.016);
  group.add(ams);
  block(ams, trim, [0.365, 0.067, 0.265], [0, 0.036, 0], 0.009);
  block(ams, interior, [0.348, 0.019, 0.009], [0, 0.069, 0.131], 0.004);
  const colors = [0xdbddd8, 0x34383b, 0x37735c, 0xbb694c];
  for (const [index, color] of colors.entries()) {
    const spool = new THREE.Group();
    spool.position.set((index - 1.5) * 0.083, 0.094, -0.008);
    ams.add(spool);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.069, 0.069, 0.052, 48), new THREE.MeshStandardMaterial({ ...finish.filament, color, roughness: 0.61 }));
    roll.rotation.z = Math.PI / 2;
    spool.add(roll);
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.004, 32), trim);
      rim.rotation.z = Math.PI / 2;
      rim.position.x = side * 0.028;
      spool.add(rim);
    }
    block(ams, trim, [0.036, 0.025, 0.018], [spool.position.x, 0.058, 0.124], 0.004);
    block(ams, light, [0.007, 0.003, 0.002], [spool.position.x, 0.066, 0.134]);
  }
  const curve = new THREE.Shape();
  curve.moveTo(-0.131, 0);
  curve.bezierCurveTo(-0.124, 0.114, -0.075, 0.12, 0, 0.12);
  curve.bezierCurveTo(0.075, 0.12, 0.124, 0.114, 0.131, 0);
  curve.lineTo(-0.131, 0);
  const lidGeometry = new THREE.ExtrudeGeometry(curve, { depth: 0.354, bevelEnabled: false, curveSegments: 24 });
  lidGeometry.translate(0, 0, -0.177);
  lidGeometry.rotateY(Math.PI / 2);
  const lid = new THREE.Mesh(lidGeometry, glass);
  lid.position.y = 0.071;
  lid.renderOrder = 2;
  ams.add(lid);

  return {
    group,
    bed: new THREE.Vector3(0, 0.214, 0.083),
    exit: new THREE.Vector3(0, 0.226, 0.318),
    update(time: number, open: number, showSample: boolean) {
      hinge.rotation.y = -open * Math.PI * 0.57;
      sample.visible = showSample;
      head.position.x = THREE.MathUtils.lerp(Math.sin(time * 1.4) * 0.055, -0.089, open);
      gantry.position.z = THREE.MathUtils.lerp(0.042 + 0.021 * Math.sin(time * 0.83), -0.031, open);
    },
  };
}
