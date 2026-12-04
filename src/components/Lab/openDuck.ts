import * as THREE from "three";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// Start beside the humanoid in the opening shot, then loop through the clear aisles.
const route = new THREE.CatmullRomCurve3([
  [-0.65, -1.38], [1.08, -1.34], [2.60, 0.19], [4.50, 2.82], [4.56, 4.88],
  [2.82, 5.94], [-0.06, 5.75], [-2.78, 4.69], [-3.55, 2.82], [-2.90, 0.87], [-2.25, -0.66],
].map(([x, z]) => new THREE.Vector3(x, 0.004, z)), true);
route.arcLengthDivisions = 480;
const lapLength = route.getLength();
const stride = 0.154; // metres covered by one cycle of the baked walk

export function buildOpenDuck(loader: GLTFLoader, onReady?: () => void) {
  const group = new THREE.Group();
  group.name = "Open Duck Mini";
  group.visible = false;
  const forward = new THREE.Vector3();
  let distance = 0, speed = 0;
  let mixer: THREE.AnimationMixer | undefined;
  let walk: THREE.AnimationAction | undefined;

  function place() {
    const u = distance / lapLength;
    route.getPointAt(u, group.position);
    route.getTangentAt(u, forward);
    group.rotation.y = Math.atan2(forward.x, forward.z);
  }
  place();

  loader.load("/models/open-duck-mini/open-duck-mini.glb", ({ scene, animations }) => {
    const cycle = THREE.AnimationClip.findByName(animations, "Walk");
    if (!cycle) return;
    scene.traverse((node) => {
      if (node instanceof THREE.Mesh) node.castShadow = node.receiveShadow = true;
    });
    group.add(scene);
    mixer = new THREE.AnimationMixer(scene);
    walk = mixer.clipAction(cycle);
    speed = stride / cycle.duration;
    group.visible = true;
    onReady?.();
  });

  return {
    group,
    update(dt: number) {
      if (!mixer || !walk || dt === 0) return;
      if (!walk.isRunning()) walk.play();
      mixer.update(dt);
      distance = (distance + speed * dt) % lapLength;
      place();
    },
    follow(position: THREE.Vector3, target: THREE.Vector3, tall: boolean) {
      const ahead = tall ? 1.22 : 1.12;
      target.copy(group.position).addScaledVector(forward, 0.045);
      target.y += 0.24;
      position.set(
        group.position.x + forward.x * ahead + forward.z * 0.81,
        group.position.y + 0.66,
        group.position.z + forward.z * ahead - forward.x * 0.81,
      );
    },
  };
}
