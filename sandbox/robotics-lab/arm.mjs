import * as THREE from "three";
import { home, trays } from "./simulation.mjs";

const lengths = [1.49, 1.36];
const shoulderY = .85;
const baseX = -1.04;
const theme = {
  ivory: 0xeceadc,
  shell: 0xc1d2c8,
  dark: 0x152825,
  steel: 0x527a6f,
  accent: 0x317f6f,
  signal: 0xf1ab60,
};

function material(color, roughness = .44, metalness = .08) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function mesh(parent, geometry, finish, x = 0, y = 0, z = 0) {
  const piece = new THREE.Mesh(geometry, finish);
  piece.position.set(x, y, z);
  piece.castShadow = true;
  piece.receiveShadow = true;
  parent.add(piece);
  return piece;
}

function cylinder(parent, radius, height, finish, x, y, z, radiusBottom = radius) {
  return mesh(parent, new THREE.CylinderGeometry(radius, radiusBottom, height, 64), finish, x, y, z);
}

function beveledBox(parent, width, height, depth, radius, finish, x, y, z) {
  const insetRadius = Math.min(radius, width / 5, height / 5, depth / 4);
  const profile = new THREE.Shape();
  const w = width / 2 - insetRadius;
  const h = height / 2 - insetRadius;
  profile.moveTo(-w, -h);
  profile.lineTo(w, -h);
  profile.lineTo(w, h);
  profile.lineTo(-w, h);
  profile.closePath();
  const geometry = new THREE.ExtrudeGeometry(profile, {
    depth: depth - 2 * insetRadius, bevelEnabled: true, bevelSize: insetRadius,
    bevelThickness: insetRadius, bevelSegments: 3, steps: 1,
  });
  geometry.translate(0, 0, -(depth - 2 * insetRadius) / 2);
  return mesh(parent, geometry, finish, x, y, z);
}

function groupAt(parent, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

function surfaceText(parent, words, x, y, z, width, height, color = "#26463c") {
  const drawing = document.createElement("canvas");
  drawing.width = 512;
  drawing.height = 128;
  const context = drawing.getContext("2d");
  context.font = "bold 72px monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = color;
  context.fillText(words, drawing.width / 2, drawing.height / 2);
  const texture = new THREE.CanvasTexture(drawing);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
  }));
  sign.rotation.x = -Math.PI / 2;
  sign.position.set(x, y, z);
  parent.add(sign);
}

function makeArm(world, finish) {
  const { ivory, shell, dark, steel, accent, signal } = finish;
  const mount = groupAt(world, baseX, .10, 0);
  cylinder(mount, .50, .13, dark, 0, .045, 0, .54);
  cylinder(mount, .46, .07, signal, 0, .145, 0);
  cylinder(mount, .41, .135, steel, 0, .242, 0, .45);
  cylinder(mount, .35, .04, dark, 0, .328, 0);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    cylinder(mount, .027, .022, steel, .47 * Math.cos(angle), .122, .47 * Math.sin(angle));
  }

  const turret = groupAt(mount, 0, 0, 0);
  beveledBox(turret, .58, .47, .60, .09, ivory, 0, .51, 0);
  beveledBox(turret, .24, .20, .61, .04, accent, .04, .46, 0);
  const shoulder = groupAt(turret, 0, shoulderY - mount.position.y, 0);

  function bearing(at, radius, depth) {
    cylinder(at, radius, depth, dark, 0, 0, 0).rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      cylinder(at, radius * .94, .08, steel, 0, 0, side * (depth / 2)).rotation.x = Math.PI / 2;
      cylinder(at, radius * .76, .036, ivory, 0, 0, side * (depth / 2 + .049)).rotation.x = Math.PI / 2;
      cylinder(at, radius * .43, .028, accent, 0, 0, side * (depth / 2 + .076)).rotation.x = Math.PI / 2;
      cylinder(at, radius * .19, .015, signal, 0, 0, side * (depth / 2 + .097)).rotation.x = Math.PI / 2;
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3;
        cylinder(at, .015, .013, dark, radius * .61 * Math.cos(angle), radius * .61 * Math.sin(angle),
          side * (depth / 2 + .072)).rotation.x = Math.PI / 2;
      }
    }
  }

  function link(at, length, width, depth) {
    beveledBox(at, length - .13, width, depth, .068, ivory, length / 2, 0, 0);
    beveledBox(at, length * .64, width * .57, depth + .03, .033, shell, length * .49, 0, 0);
    beveledBox(at, length * .47, .047, depth + .05, .021, accent, length * .49, 0, 0);
    for (const side of [-1, 1]) {
      beveledBox(at, .10, .045, .02, .004, signal, length * .67, 0, side * (depth / 2 + .036));
    }
    const cablePath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(.12, width * .33, -.09),
      new THREE.Vector3(length * .30, width * .69, -.09),
      new THREE.Vector3(length * .66, width * .69, -.09),
      new THREE.Vector3(length - .10, width * .36, -.09),
    ]);
    mesh(at, new THREE.TubeGeometry(cablePath, 24, .032, 8, false), dark);
  }

  link(shoulder, lengths[0], .39, .39);
  bearing(shoulder, .30, .49);
  const elbow = groupAt(shoulder, lengths[0], 0, 0);
  link(elbow, lengths[1], .31, .30);
  bearing(elbow, .246, .40);
  const wrist = groupAt(elbow, lengths[1], 0, 0);
  bearing(wrist, .15, .29);
  cylinder(wrist, .12, .15, steel, 0, -.13, 0);
  beveledBox(wrist, .35, .10, .29, .025, dark, 0, -.225, 0);
  beveledBox(wrist, .24, .033, .27, .012, signal, 0, -.282, 0);

  const fingers = [-1, 1].map((side) => {
    const finger = groupAt(wrist, 0, -.25, 0);
    beveledBox(finger, .068, .23, .083, .015, dark, 0, -.10, 0);
    beveledBox(finger, .105, .056, .110, .010, signal, -side * .018, -.224, 0);
    return finger;
  });

  return { turret, shoulder, elbow, wrist, fingers };
}

function pose(arm, position, grip, shape) {
  const [x, y, z] = position;
  const dx = x - baseX;
  const height = y + .425 - shoulderY;
  const radius = Math.hypot(dx, z);
  const reach = THREE.MathUtils.clamp(Math.hypot(radius, height), .15, lengths[0] + lengths[1] - .002);
  const [a, b] = lengths;
  const shoulder = Math.atan2(height, radius) + Math.acos((a * a + reach * reach - b * b) / (2 * a * reach));
  const elbow = -Math.acos((reach * reach - a * a - b * b) / (2 * a * b));
  arm.turret.rotation.y = -Math.atan2(z, dx);
  arm.shoulder.rotation.z = shoulder;
  arm.elbow.rotation.z = elbow;
  arm.wrist.rotation.z = -(shoulder + elbow);
  const closed = shape === "cylinder" ? .174 : .16;
  const aperture = THREE.MathUtils.lerp(.245, closed, grip);
  arm.fingers[0].position.x = -aperture;
  arm.fingers[1].position.x = aperture;
}

function buildWorkbench(world, finish, hero) {
  const { dark, steel, accent, ivory, shell, signal } = finish;
  mesh(world, new THREE.PlaneGeometry(16, 16), new THREE.ShadowMaterial({ opacity: .29 }), 0, -.33, 0).rotation.x = -Math.PI / 2;
  cylinder(world, 2.00, .10, dark, 0, -.25, 0, 1.94);
  cylinder(world, 2.13, .11, steel, 0, -.145, 0, 2.00);
  cylinder(world, 2.13, .045, accent, 0, -.067, 0);
  cylinder(world, 2.09, .14, shell, 0, .025, 0, 2.13);
  cylinder(world, 1.97, .017, ivory, 0, .098, 0);
  const lineMaterial = new THREE.MeshBasicMaterial({ color: 0x74998d, transparent: true, opacity: .70, depthWrite: false });
  const ring = mesh(world, new THREE.RingGeometry(1.83, 1.845, 100), lineMaterial, 0, .108, 0);
  ring.rotation.x = -Math.PI / 2;
  ring.castShadow = false;
  for (let i = 0; i < 36; i++) {
    const angle = i * Math.PI / 18;
    const dash = mesh(world, new THREE.BoxGeometry(i % 3 ? .065 : .105, .005, .015),
      i % 3 ? steel : accent, Math.cos(angle) * 1.93, .111, Math.sin(angle) * 1.93);
    dash.rotation.y = -angle;
    dash.castShadow = false;
  }
  for (const [x, z] of [[1.2, 1.06], [-.48, -1.61], [-.30, 1.57], [-1.70, -.30]]) {
    cylinder(world, .042, .019, dark, x, .115, z);
    beveledBox(world, .047, .012, .009, .002, shell, x, .127, z);
  }

  surfaceText(world, "MOTION LAB", -.70, .11, 1.13, .90, .22);
  for (let i = 0; i < 7; i++) {
    const stripe = mesh(world, new THREE.BoxGeometry(.043, .008, .14), accent, -.99 + i * .069, .115, .895);
    stripe.rotation.y = -.43;
    stripe.castShadow = false;
  }

  const pad = (parent, x, z) => beveledBox(parent, .49, .045, .45, .027, steel, x, .126, z);
  const sort = new THREE.Group();
  world.add(sort);
  const trayLights = trays.map(({ position: [x, , z], label }) => {
    pad(sort, x, z).position.y = .129;
    const light = beveledBox(sort, .41, .02, .37, .022, dark, x, .155, z);
    surfaceText(sort, label, x, .173, z, .44, .17, "#e1f5ed");
    return light;
  });
  const single = new THREE.Group();
  world.add(single);
  const stand = beveledBox(single, .61, .05, .54, .03, steel, 1.09, .126, -.47);
  const block = beveledBox(single, .40, .30, .35, .038, dark, 1.09, .30, -.47);
  const top = beveledBox(single, .34, .024, .30, .01, accent, 1.09, .449, -.47);

  const workpieces = {
    block: beveledBox(world, .26, .25, .26, .023, signal, 0, .28, 0),
    cylinder: cylinder(world, .14, .25, signal, 0, .28, 0),
    wedge: makeWedge(world, signal),
  };
  const pedestal = pad(world, .57, .86);
  pedestal.material = accent;
  beveledBox(world, .32, .14, .24, .029, dark, -.25, .174, -1.22);
  surfaceText(world, "IC", -.25, .251, -1.22, .29, .16, "#ffd09d");
  if (hero) {
    for (let i = 0; i < 5; i++) {
      for (const side of [-1, 1]) {
        beveledBox(world, .032, .02, .052, .002, steel, -.35 + i * .049, .123, -1.22 + side * .134);
      }
    }
  }

  return { workpieces, sort, single, stand, block, top, trayLights };
}

function makeWedge(world, finish) {
  const shape = new THREE.Shape();
  shape.moveTo(-.135, -.118);
  shape.lineTo(.135, -.118);
  shape.lineTo(-.09, .110);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: .22, bevelEnabled: true, bevelSize: .010, bevelThickness: .01, bevelSegments: 3, steps: 1,
  });
  geometry.translate(0, 0, -.11);
  return mesh(world, geometry, finish);
}

function makeOrbit(world) {
  const subdued = new THREE.LineBasicMaterial({ color: 0xb8e2d1, transparent: true, opacity: .5 });
  const points = Array.from({ length: 100 }, (_, index) => {
    const angle = index * Math.PI * 2 / 100;
    return new THREE.Vector3(Math.cos(angle) * 2.39, -.16, Math.sin(angle) * 2.39);
  });
  world.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), subdued));
  const glowing = new THREE.MeshBasicMaterial({ color: 0xffc485 });
  const markers = points.filter((_, index) => index % 25 === 7);
  for (const point of markers) {
    const marker = mesh(world, new THREE.OctahedronGeometry(.050), glowing, point.x, point.y, point.z);
    marker.castShadow = false;
  }
}

function makeSignals(world) {
  const wire = new THREE.LineDashedMaterial({ color: 0xffc485, dashSize: .065, gapSize: .043 });
  const route = new THREE.Line(new THREE.BufferGeometry(), wire);
  world.add(route);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(.27, .012, 8, 64),
    new THREE.MeshBasicMaterial({ color: 0xffc485, transparent: true, opacity: .95 }),
  );
  ring.rotation.x = Math.PI / 2;
  world.add(ring);
  const packet = new THREE.Mesh(
    new THREE.SphereGeometry(.047, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe2a9 }),
  );
  world.add(packet);
  return { route, ring, packet };
}

export function createArmView(container, { hero = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  container.append(renderer.domElement);

  const world = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3.1, 3.1, 2.7, -2.7, .1, 24);
  world.add(new THREE.HemisphereLight(0xe5fff6, 0x3f7263, 1.6));
  const key = new THREE.DirectionalLight(0xffe4c3, 3.5);
  key.position.set(-3.5, 7.5, 4.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -3.4;
  key.shadow.camera.right = key.shadow.camera.top = 3.4;
  key.shadow.normalBias = .026;
  key.shadow.bias = -.00018;
  world.add(key);

  const rim = new THREE.DirectionalLight(0x80dfc1, 2.6);
  rim.position.set(2.1, 4.0, -5.7);
  world.add(rim);
  const fill = new THREE.PointLight(0xb5e4d3, 7, 8);
  fill.position.set(3, .8, 3);
  world.add(fill);

  const finish = Object.fromEntries(Object.entries(theme).map(([name, color]) => [
    name, material(color, name === "signal" ? .34 : .43, name === "steel" ? .27 : .09),
  ]));
  makeOrbit(world);
  const workbench = buildWorkbench(world, finish, hero);
  const arm = makeArm(world, finish);
  const { ring, route, packet } = makeSignals(world);
  let orbit = hero ? .70 : .62;
  let desiredOrbit = orbit;
  let drag;
  let dirty = true;
  let currentState = { hand: home, part: [.57, .28, .86], grip: 0 };
  let lastPhase;
  let lastOrigin;
  let path;
  let currentShape = "wedge";

  function draw() {
    if (!dirty) return;
    const radius = 6.1;
    camera.position.set(Math.sin(orbit) * radius, 3.68, Math.cos(orbit) * radius);
    camera.lookAt(0, .80, 0);
    renderer.render(world, camera);
    dirty = false;
  }

  function resize() {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height) return;
    const aspect = width / height;
    const heightRange = Math.max(hero ? 2.32 : 2.36, 2.71 / aspect);
    camera.left = -heightRange * aspect;
    camera.right = heightRange * aspect;
    camera.top = heightRange;
    camera.bottom = -heightRange;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    dirty = true;
    draw();
  }

  function setTask({ taskId, task, goal }) {
    currentShape = task.shape;
    workbench.sort.visible = taskId === "sort";
    workbench.single.visible = taskId !== "sort";
    workbench.block.visible = workbench.top.visible = taskId === "stack";
    workbench.stand.material = finish.steel;
    for (const [name, model] of Object.entries(workbench.workpieces)) model.visible = name === currentShape;
    workbench.trayLights.forEach((light) => { light.material = finish.dark; });
    route.geometry.dispose();
    route.geometry = new THREE.BufferGeometry();
    lastOrigin = undefined;
    lastPhase = undefined;
    setState({ hand: home, part: task.start, grip: 0 });
    updateSignals(null, 0, goal);
    draw();
  }

  function setState(state) {
    currentState = state;
    workbench.workpieces[currentShape].position.set(...state.part);
    pose(arm, state.hand, state.grip, currentShape);
    dirty = true;
  }

  function updateSignals(phase, time, goal, animation) {
    const [x, y, z] = currentState.part;
    ring.visible = phase === "perceive" || phase === "feedback";
    if (ring.visible) {
      ring.position.set(x, y - .105, z);
      ring.scale.setScalar(1 + .09 * Math.sin(time * 9));
    }
    route.visible = phase === "plan" || phase === "act";
    if (route.visible && (phase !== lastPhase || lastOrigin === undefined)) {
      if (phase === "plan" || lastOrigin === undefined) lastOrigin = [...currentState.part];
      const [startX, startY, startZ] = lastOrigin;
      const [goalX, goalY, goalZ] = goal;
      path = new THREE.CatmullRomCurve3([
        new THREE.Vector3(startX, startY, startZ),
        new THREE.Vector3(startX, 1.13, startZ),
        new THREE.Vector3(goalX, 1.13, goalZ),
        new THREE.Vector3(goalX, goalY, goalZ),
      ]);
      route.geometry.dispose();
      route.geometry = new THREE.BufferGeometry().setFromPoints(path.getPoints(40));
      route.computeLineDistances();
    }
    packet.visible = phase === "plan" && animation;
    if (packet.visible) path.getPointAt((time * .87) % 1, packet.position);
    if (phase !== lastPhase) {
      workbench.trayLights.forEach((light, index) => {
        light.material = phase && phase !== "perceive" && trays[index].position === goal ? finish.accent : finish.dark;
      });
      workbench.stand.material = phase && phase !== "perceive" ? finish.accent : finish.steel;
    }
    lastPhase = phase;
    dirty = true;
  }

  function moveCamera(now, animation, scroll) {
    const targetOrbit = desiredOrbit + (animation ? scroll * .38 : 0);
    if (Math.abs(targetOrbit - orbit) > .001) {
      orbit = animation ? THREE.MathUtils.lerp(orbit, targetOrbit, .25) : targetOrbit;
      dirty = true;
    }
    if (hero && animation && !drag && now !== null) {
      const seconds = now / 1000;
      setState({
        hand: [.66 + Math.sin(seconds * .85) * .085, 1.04 + Math.sin(seconds * 1.2) * .09,
          .54 + Math.cos(seconds * .87) * .14],
        part: [.57, .28, .86],
        grip: .15 + Math.sin(seconds * 1.05) * .11,
      });
    }
    draw();
  }

  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (event) => {
    drag = { x: event.clientX, orbit: desiredOrbit };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drag) return;
    desiredOrbit = drag.orbit - (event.clientX - drag.x) * .008;
  });
  canvas.addEventListener("lostpointercapture", () => { drag = undefined; });
  new ResizeObserver(resize).observe(container);
  setState(currentState);
  ring.visible = false;
  route.visible = false;
  packet.visible = false;
  resize();

  return {
    setTask, setState, updateSignals, moveCamera, draw,
    rotate: () => { desiredOrbit += Math.PI / 4; },
  };
}
