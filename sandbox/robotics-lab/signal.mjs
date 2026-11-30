import * as THREE from "three";

const moss = 0x9ae5c5;
const amber = 0xffbe73;
const highlights = [amber, moss, 0xf2fff4];

function surface(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function trace(parent, points, color, opacity = 1) {
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }),
  );
  parent.add(line);
}

export function createSignalView(container) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-4.4, 4.4, 2.2, -2.2, .1, 40);
  const light = new THREE.DirectionalLight(0xffddb9, 3.0);
  light.position.set(-3, 5, 5);
  scene.add(light, new THREE.HemisphereLight(0xdefff2, 0x426c62, 1.7));
  const rim = new THREE.DirectionalLight(moss, 1.7);
  rim.position.set(4, 3, -4);
  scene.add(rim);
  const nodes = [-2.6, 0, 2.6].map((x) => {
    const node = new THREE.Group();
    node.position.x = x;
    scene.add(node);
    return node;
  });
  const glint = new THREE.MeshBasicMaterial({ color: 0xffd199, toneMapped: false });
  const metal = new THREE.MeshStandardMaterial({ color: 0x688d80, metalness: .26, roughness: .29 });
  const casing = new THREE.MeshStandardMaterial({ color: 0xe3eddf, metalness: .19, roughness: .38 });

  const inspected = new THREE.IcosahedronGeometry(.78, 0);
  const crystal = surface(nodes[0], inspected, new THREE.MeshPhysicalMaterial({
    color: amber, roughness: .21, metalness: .23, flatShading: true,
  }));
  const envelope = surface(nodes[0], new THREE.IcosahedronGeometry(1.02, 1),
    new THREE.MeshBasicMaterial({ color: moss, wireframe: true, transparent: true, opacity: .32 }));
  const scan = surface(nodes[0], new THREE.RingGeometry(.95, .97, 64), glint);
  scan.rotation.x = -Math.PI / 2;

  const layers = [-.56, -.20, .16].map((y) => {
    const disc = surface(nodes[1], new THREE.CylinderGeometry(.93, .93, .046, 6), metal, 0, y);
    disc.rotation.y = Math.PI / 6;
    return disc;
  });
  const route = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.73, -.19, .30),
    new THREE.Vector3(-.21, .54, .17),
    new THREE.Vector3(.32, .33, -.29),
    new THREE.Vector3(.73, .19, -.12),
  ]);
  surface(nodes[1], new THREE.TubeGeometry(route, 40, .022, 6, false), glint);
  for (const point of route.points) {
    surface(nodes[1], new THREE.SphereGeometry(.084, 12, 12), glint, point.x, point.y, point.z);
  }

  const rotor = new THREE.Group();
  nodes[2].add(rotor);
  surface(rotor, new THREE.TorusGeometry(.74, .105, 12, 64), casing);
  surface(rotor, new THREE.TorusGeometry(.91, .036, 10, 64), metal);
  surface(rotor, new THREE.SphereGeometry(.25, 24, 18), metal);
  for (let index = 0; index < 6; index++) {
    const angle = index * Math.PI / 3;
    const spoke = surface(rotor, new THREE.BoxGeometry(.54, .07, .07), metal, .45 * Math.cos(angle), .45 * Math.sin(angle));
    spoke.rotation.z = angle;
  }

  const rails = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.60, -1.05, .42),
    new THREE.Vector3(-1.30, -1.15, .61),
    new THREE.Vector3(0, -1.05, .42),
    new THREE.Vector3(1.30, -1.15, .61),
    new THREE.Vector3(2.60, -1.05, .42),
  ]);
  trace(scene, rails.getPoints(70), moss, .52);
  for (const [index, node] of nodes.entries()) {
    const marker = new THREE.MeshBasicMaterial({ color: highlights[index], transparent: true, opacity: .32 });
    const ring = surface(scene, new THREE.RingGeometry(.94, .962, 64), marker, node.position.x, -1.055);
    ring.rotation.x = -Math.PI / 2;
    trace(scene, [new THREE.Vector3(node.position.x, -1.05, .42), new THREE.Vector3(node.position.x, -.53, .42)], moss, .35);
    node.userData.marker = marker;
  }
  const packet = surface(scene, new THREE.SphereGeometry(.055, 14, 10), glint);
  let active = 0;
  let dirty = true;
  let lastAnimation;

  function draw(time, animate) {
    const t = animate ? time / 1000 : 0;
    const easing = animate ? .14 : 1;
    for (const [index, node] of nodes.entries()) {
      const emphasis = index === active ? 1 : 0;
      node.scale.setScalar(THREE.MathUtils.lerp(node.scale.x, .84 + .23 * emphasis, easing));
      node.userData.marker.opacity = .27 + .65 * emphasis;
    }

    crystal.rotation.set(.37, t * .52, .15);
    envelope.rotation.y = -t * .16;
    scan.position.y = Math.sin(t * 1.9) * .66;
    layers.forEach((layer, index) => { layer.rotation.y = Math.PI / 6 + Math.sin(t + index / 2) * .075; });
    rotor.rotation.set(.27, -.22, t * -.54);
    rails.getPointAt(animate ? (t * .31) % 1 : active / 2, packet.position);
    renderer.render(scene, camera);
    dirty = false;
  }

  function resize() {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height) return;
    const aspect = width / height;
    const range = Math.max(1.58, 4.08 / aspect);
    camera.left = -aspect * range;
    camera.right = aspect * range;
    camera.top = range;
    camera.bottom = -range;
    camera.position.set(0, 2.55, 7.8);
    camera.lookAt(0, -.03, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    dirty = true;
    draw(0, false);
  }

  new ResizeObserver(resize).observe(container);
  resize();

  return {
    select(index) {
      active = index;
      dirty = true;
    },
    tick(time, animation) {
      if (dirty || animation || lastAnimation !== animation) draw(time, animation);
      lastAnimation = animation;
    },
  };
}
