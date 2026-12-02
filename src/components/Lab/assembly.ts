import * as THREE from "three";

export type AssemblyArea = {
  bed: THREE.Vector3;
  exit: THREE.Vector3;
};

export const FIRST_PRINT = 0.07;
export const ASSEMBLY_COMPLETE = 0.96;
const CLEAR_DOOR = 0.052;
const WAVES = [
  { joint: "", departure: FIRST_PRINT, spread: 0.105, duration: 0.34, approach: [-0.55, 0.36, 0.40] },
  { joint: "r_shoulder_out_joint", departure: 0.23, spread: 0.095, duration: 0.345, approach: [-0.52, 0.17, 0.48] },
  { joint: "l_shoulder_out_joint", departure: 0.335, spread: 0.105, duration: 0.36, approach: [0.70, 0.35, 0.60] },
  { joint: "head_roll_joint", departure: 0.48, spread: 0.09, duration: 0.365, approach: [-0.18, 0.55, 0.30] },
];
const lastWave = WAVES[WAVES.length - 1];
const lastExit = lastWave.departure + lastWave.spread + CLEAR_DOOR;

export function assemblyDoorOpen(progress: number) {
  const { smoothstep } = THREE.MathUtils;
  return smoothstep(progress, 0.012, FIRST_PRINT - 0.01) * (1 - smoothstep(progress, lastExit, lastExit + 0.13));
}

export function buildRobotAssembly(model: THREE.Object3D, area: AssemblyArea) {
  // Copy the actual meshes so the printer, flight and live robot use the same parts.
  const group = new THREE.Group();
  group.name = "Printer to stand assembly";
  group.visible = false;
  type Piece = { pivot: THREE.Object3D; center: THREE.Vector3; rotation: THREE.Quaternion; scale: THREE.Vector3; size: number };
  const waves = WAVES.map((spec) => ({ spec, parts: [] as Piece[] }));
  const joints = new Map(waves.map((wave) => [wave.spec.joint, wave]));
  model.updateWorldMatrix(true, true);
  model.traverseVisible((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    let wave = waves[0];
    for (let parent = node.parent; parent && parent !== model; parent = parent.parent) {
      const match = parent.name && joints.get(parent.name);
      if (match) { wave = match; break; }
    }
    node.geometry.computeBoundingBox();
    const bounds = node.geometry.boundingBox!.clone();
    const localCenter = bounds.getCenter(new THREE.Vector3());
    const size = bounds.applyMatrix4(node.matrixWorld).getSize(new THREE.Vector3()).length();
    const center = node.localToWorld(localCenter.clone());
    const rotation = new THREE.Quaternion(), scale = new THREE.Vector3();
    node.matrixWorld.decompose(new THREE.Vector3(), rotation, scale);
    const mesh = node.clone(false);
    mesh.position.copy(localCenter).negate();
    mesh.quaternion.identity();
    mesh.scale.setScalar(1);
    const pivot = new THREE.Group();
    pivot.add(mesh);
    group.add(pivot);
    wave.parts.push({ pivot, center, rotation, scale, size });
  });

  // Larger shells lead each wave. The approach points bring the arms in from opposite sides.
  const flights = waves.flatMap(({ spec, parts }) => parts.sort((a, b) => b.size - a.size).map((piece, index) => {
    const lane = ((index * 5) % 13) / 12;
    const outward = area.exit.clone().add(new THREE.Vector3(0.65, 0.44 + 0.31 * lane, 0.77));
    const approach = piece.center.clone().add(new THREE.Vector3().fromArray(spec.approach));
    approach.y += lane * 0.15;
    return {
      ...piece,
      departure: spec.departure + spec.spread * index / Math.max(1, parts.length - 1),
      duration: spec.duration - 0.021 * lane,
      path: new THREE.CubicBezierCurve3(area.exit, outward, approach, piece.center),
      printScale: Math.min(1, 0.16 / piece.size),
    };
  }));

  const { smoothstep, lerp } = THREE.MathUtils;
  const spin = new THREE.Quaternion();
  const travelAxis = new THREE.Vector3(0.37, 0.72, 0.59).normalize();
  let lastProgress = -1;

  return {
    group,
    update(progress: number) {
      if (progress === lastProgress) return;
      lastProgress = progress;
      for (const { pivot, rotation, scale, departure, duration, path, printScale } of flights) {
        const time = progress - departure;
        pivot.visible = time > 0;
        if (!pivot.visible) continue;
        const flight = smoothstep(time, CLEAR_DOOR, duration);
        if (flight > 0) path.getPoint(flight, pivot.position);
        else {
          const release = smoothstep(time, 0, CLEAR_DOOR);
          pivot.position.lerpVectors(area.bed, area.exit, release);
          pivot.position.y += 0.024 * Math.sin(Math.PI * release);
        }
        pivot.quaternion.copy(rotation).multiply(spin.setFromAxisAngle(travelAxis, Math.sin(Math.PI * flight) * 1.35));
        const emerging = lerp(0.04, 1, smoothstep(time, 0, CLEAR_DOOR * 0.64));
        pivot.scale.copy(scale).multiplyScalar(lerp(printScale * emerging, 1, flight));
      }
    },
  };
}
