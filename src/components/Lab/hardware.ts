/* The robot's real hardware, for the "Inside the robot" view on /lab.

   What is on the robot (as its builder describes it):
   - two Arduino Megas on the back, each with a custom PCB; the left board runs the left side
     of the body and the right board the right side
   - a 6 V 12 Ah sealed lead-acid battery on the back, under the boards
   - breakout boards on each shoulder and each elbow, two in the chest, and one in the head
     next to a PCA9685
   - an actuator at every joint; each has three wires that run to the closest breakout board,
     and each breakout board has a ribbon cable back to the main board for its side
   - a speaker in the belly's front plate and a camera in each eye

   Everything is placed in scene coordinates with the robot standing at rest (metres, y up,
   robot facing +z, its left arm at +x) and then handed to the link it rides on. Sizes are
   the real parts' sizes; exact positions and cable routes are a best fit to the model, not a
   survey of the physical robot. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const HARDWARE = ["boards", "breakouts", "battery", "speaker", "cameras", "servos", "actuators"] as const;
export type HardwareId = (typeof HARDWARE)[number];

/* Which joints run on home-built actuators instead of bought servos. ASSUMPTION: the eight
   arm and shoulder joints, the priciest servo line in the InMoov parts list. Edit this list
   to match the real robot; anything not listed is drawn as a regular servo. */
const HOMEBUILT = ["shoulder_out", "shoulder_lift", "upper_arm_roll", "elbow_flex"];
/* The head has one breakout board, so one ribbon. ASSUMPTION: it runs to the left board, as
   the head does in the stock InMoov wiring. */
const HEAD_BOARD: "L" | "R" = "L";

export type Hardware = {
  /** every piece, for showing and hiding */
  groups: THREE.Object3D[];
  /** where each part's pin sits; `normal` (in the anchor's own frame) is the side it can be seen from */
  anchors: Record<HardwareId, { o: THREE.Object3D; normal?: THREE.Vector3 }>;
  /** light one part up (0-1); the rest go dark */
  glow: (id: HardwareId | null, k: number) => void;
};

type V3 = [number, number, number];
const HALF = Math.PI / 2;
const vec = (p: V3) => new THREE.Vector3(p[0], p[1], p[2]);

/* Collects primitives by material, then bakes one mesh per material. */
class Kit {
  private bins = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(mat: THREE.Material, geo: THREE.BufferGeometry, x = 0, y = 0, z = 0) {
    geo.translate(x, y, z);
    const bin = this.bins.get(mat);
    if (bin) bin.push(geo); else this.bins.set(mat, [geo]);
    return this;
  }
  box(mat: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
    return this.add(mat, new THREE.BoxGeometry(w, h, d), x, y, z);
  }
  cyl(mat: THREE.Material, r: number, len: number, axis: "x" | "y" | "z", x = 0, y = 0, z = 0, seg = 24) {
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    if (axis === "x") g.rotateZ(HALF); else if (axis === "z") g.rotateX(HALF);
    return this.add(mat, g, x, y, z);
  }
  build() {
    const group = new THREE.Group();
    this.bins.forEach((geos, mat) => {
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
      geos.forEach((g) => g.dispose());
      mesh.castShadow = true;
      group.add(mesh);
    });
    return group;
  }
}

function boardTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  draw(cv.getContext("2d")!);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
/* copper traces: right-angled runs between random points, with a via at each end */
function traces(c: CanvasRenderingContext2D, w: number, h: number, n: number, line: string, via: string, seed: number) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  c.lineWidth = 2;
  c.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const x0 = 14 + rnd() * (w - 28), y0 = 14 + rnd() * (h - 28), x1 = 14 + rnd() * (w - 28), y1 = 14 + rnd() * (h - 28);
    c.strokeStyle = line;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y1); c.lineTo(x1, y1); c.stroke();
    c.fillStyle = via;
    for (const [x, y] of [[x0, y0], [x1, y1]]) { c.beginPath(); c.arc(x, y, 2.6, 0, Math.PI * 2); c.fill(); }
  }
}

export function buildHardware(scene: THREE.Scene, model: THREE.Object3D, accent: number): Hardware {
  const groups: THREE.Object3D[] = [];
  const lit = Object.fromEntries(HARDWARE.map((id) => [id, []])) as unknown as Record<HardwareId, THREE.MeshStandardMaterial[]>;
  // `gain` scales the highlight: printed boards take less of it, so their artwork stays readable
  const mat = (ids: HardwareId[], p: THREE.MeshStandardMaterialParameters, gain = 1) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1, ...p, emissive: accent, emissiveIntensity: 0 });
    m.userData.gain = gain;
    ids.forEach((id) => lit[id].push(m));
    return m;
  };
  const plain = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.1, ...p });

  const black = plain({ color: 0x15171a, roughness: 0.6 });
  const silver = plain({ color: 0xc9d0d6, roughness: 0.25, metalness: 1 });
  const gold = plain({ color: 0xd9b55c, roughness: 0.3, metalness: 1 });
  const white = plain({ color: 0xf2f3f1, roughness: 0.5 });

  /* hand a finished piece to the link it rides on, keeping where it is in the scene */
  const mount = (g: THREE.Object3D, link: string, pos: V3, quat?: THREE.Quaternion) => {
    g.position.set(...pos);
    if (quat) g.quaternion.copy(quat);
    scene.add(g);
    g.updateMatrixWorld(true);
    (model.getObjectByName(link) ?? model).attach(g);
    groups.push(g);
    return g;
  };
  /* orientation with local z along `z` and local x along `x` */
  const basis = (z: V3, x: V3) => {
    const Z = vec(z).normalize(), X = vec(x).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, new THREE.Vector3().crossVectors(Z, X), Z));
  };
  const BACK = basis([0, 0, -1], [-1, 0, 0]); // flat on the robot's back, top face outward
  const FRONT = basis([0, 0, 1], [1, 0, 0]);  // facing forward

  /* ---- cables: drawn in scene coordinates, baked per colour and hung on the torso ---- */
  const cables = new Kit();
  // a servo lead is three wires: signal, power, ground
  const leadMats = [0xe8872a, 0xb8322b, 0x4a3327].map((color) => mat(["breakouts"], { color, roughness: 0.6 }));
  const ribbonMat = mat(["breakouts"], {
    roughness: 0.7,
    side: THREE.DoubleSide,
    map: (() => {
      const t = boardTexture(80, 8, (c) => {
        for (let i = 0; i < 10; i++) { c.fillStyle = i === 0 ? "#c0392b" : i % 2 ? "#aeb4ba" : "#c3c8cd"; c.fillRect(i * 8, 0, 7, 8); c.fillStyle = "#7d848b"; c.fillRect(i * 8 + 7, 0, 1, 8); }
      });
      t.wrapT = THREE.RepeatWrapping;
      return t;
    })(),
  }, 0.5);
  const tube = (m: THREE.Material, pts: THREE.Vector3[], r: number) => {
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    cables.add(m, new THREE.TubeGeometry(curve, Math.max(10, Math.min(40, Math.round(curve.getLength() * 150))), r, 5));
  };
  /* a flat ribbon cable along a path; its flat side starts square to `normal` and is carried
     along the curve without twisting */
  const ribbon = (pts: THREE.Vector3[], normal: THREE.Vector3, width = 0.0125) => {
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const N = 56, len = curve.getLength();
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
    const w = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      const p = curve.getPoint(i / N), t = curve.getTangent(i / N);
      if (i === 0) w.crossVectors(t, normal).normalize(); else w.addScaledVector(t, -w.dot(t)).normalize();
      n.crossVectors(w, t).normalize();
      for (const s of [-1, 1]) {
        pos.push(p.x + w.x * s * width / 2, p.y + w.y * s * width / 2, p.z + w.z * s * width / 2);
        nor.push(n.x, n.y, n.z);
        uv.push(s < 0 ? 0 : 1, (i / N) * (len / 0.01));
      }
      if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    cables.add(ribbonMat, geo);
  };

  /* ---- the two Arduino Megas, each with a custom PCB plugged onto it ---- */
  const megaMat = mat(["boards"], {
    roughness: 0.45,
    map: boardTexture(256, 488, (c) => {
      c.fillStyle = "#0b6d79"; c.fillRect(0, 0, 256, 488);
      traces(c, 256, 488, 46, "#2c9aa6", "#bfe6ea", 11);
      c.fillStyle = "#e8f6f7";
      c.font = "600 22px sans-serif";
      c.save(); c.translate(128, 300); c.rotate(-HALF); c.textAlign = "center"; c.fillText("MEGA 2560", 0, 8); c.restore();
    }),
  }, 0.4);
  const customMat = mat(["boards"], {
    roughness: 0.5,
    map: boardTexture(320, 436, (c) => {
      c.fillStyle = "#11161b"; c.fillRect(0, 0, 320, 436);
      traces(c, 320, 436, 60, "#2a333c", "#d9b55c", 29);
      c.strokeStyle = "rgba(255,255,255,0.75)"; c.lineWidth = 2;
      c.strokeRect(10, 10, 300, 416);
    }),
  }, 0.45);
  const terminal = plain({ color: 0x2f9e55, roughness: 0.5 });
  const cap = plain({ color: 0x1b2a4a, roughness: 0.35, metalness: 0.3 });
  const MEGA: V3 = [0.072, 1.56, -0.069];   // the left board's centre; the right one mirrors it
  const PCB_Y = -0.075, PCB_Z = 0.0125;     // the custom PCB, relative to its Mega
  // ribbon sockets on the custom PCB: [across, along] from its centre
  const SOCKETS = { topOut: [1, 0.026], topIn: [-1, 0.026], lowOut: [1, 0.002], lowIn: [-1, 0.002] } as const;
  for (const side of [-1, 1]) {
    const k = new Kit();
    // the Mega: 101.6 x 53.3 mm
    k.box(megaMat, 0.0533, 0.1016, 0.0016);
    k.box(black, 0.0026, 0.086, 0.0085, -0.0244, -0.004, 0.005).box(black, 0.0026, 0.086, 0.0085, 0.0244, -0.004, 0.005); // header rails
    k.box(black, 0.046, 0.0052, 0.0085, 0, -0.0478, 0.005);
    k.box(silver, 0.012, 0.016, 0.0108, -0.011, 0.0478, 0.0062); // USB socket
    k.box(black, 0.009, 0.0135, 0.0108, 0.015, 0.0462, 0.0062);  // power jack
    k.box(black, 0.014, 0.014, 0.0014, 0, 0.004, 0.0015);        // the microcontroller
    k.cyl(silver, 0.0018, 0.009, "x", 0.008, 0.028, 0.0026, 10);
    // the custom PCB plugs onto the Mega's end connector and hangs below it, so both boards show
    k.box(customMat, 0.066, 0.09, 0.0016, 0, PCB_Y, PCB_Z);
    k.box(black, 0.046, 0.0052, 0.0052, 0, -0.0478, PCB_Z - 0.0034);
    for (const [sx, sy] of Object.values(SOCKETS)) k.box(black, 0.0215, 0.0078, 0.0082, sx * 0.016, PCB_Y + sy, PCB_Z + 0.0049); // ribbon sockets
    k.box(black, 0.012, 0.012, 0.0016, 0, PCB_Y - 0.016, PCB_Z + 0.0016);
    k.box(terminal, 0.022, 0.008, 0.0095, 0, PCB_Y - 0.036, PCB_Z + 0.0055); // battery in
    k.cyl(cap, 0.0045, 0.011, "z", 0.022, PCB_Y - 0.032, PCB_Z + 0.0063, 16).cyl(silver, 0.0036, 0.0006, "z", 0.022, PCB_Y - 0.032, PCB_Z + 0.0121, 16);
    for (const [x, y] of [[-0.029, 0.041], [0.029, 0.041], [-0.029, -0.041], [0.029, -0.041]]) k.cyl(silver, 0.0016, 0.012, "z", x, PCB_Y + y, PCB_Z - 0.006, 8);
    mount(k.build(), "torso_link", [side * MEGA[0], MEGA[1], MEGA[2]], BACK);
  }
  /* a point on a custom PCB, in scene coordinates: `out` is toward the arm, `up` along the board */
  const onBoard = (side: number, out: number, up: number, lift = 0.0095) =>
    new THREE.Vector3(side * (MEGA[0] + out), MEGA[1] + PCB_Y + up, MEGA[2] - PCB_Z - lift);

  /* ---- breakout boards: a row of 3-pin servo headers and a ribbon socket ---- */
  const hubMat = mat(["breakouts"], { color: 0x1f5fb8, roughness: 0.5 });
  type Hub = { pin: (i: number, j: number) => THREE.Vector3; plug: THREE.Vector3; out: THREE.Vector3; away: THREE.Vector3; next: number };
  /* `edge`: which edge the ribbon leaves from (1 top, -1 bottom); the servo headers take the other */
  const hub = (link: string, pos: V3, quat: THREE.Quaternion, n: number, edge: 1 | -1): Hub => {
    const pitch = 0.0068, w = Math.max(0.03, n * pitch + 0.01), h = 0.03, rowY = -edge * (h / 2 - 0.0062), plugY = edge * (h / 2 - 0.0046);
    const k = new Kit();
    k.box(hubMat, w, h, 0.0016);
    k.box(black, n * pitch, 0.0084, 0.0026, 0, rowY, 0.0021);
    for (let i = 0; i < n; i++) k.box(gold, 0.0012, 0.0066, 0.0036, (i - (n - 1) / 2) * pitch, rowY, 0.0052);
    k.box(black, 0.0215, 0.0072, 0.0082, 0, plugY, 0.0049);
    k.box(black, 0.0062, 0.0062, 0.0014, w * 0.26, 0, 0.0015);
    mount(k.build(), link, pos, quat);
    const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(quat).add(vec(pos));
    return {
      pin: (i, j) => at((i - (n - 1) / 2) * pitch, rowY + (j - 1) * 0.0025, 0.0068),
      plug: at(0, plugY, 0.009),
      out: new THREE.Vector3(0, 0, 1).applyQuaternion(quat),
      away: new THREE.Vector3(0, edge, 0).applyQuaternion(quat),
      next: 0,
    };
  };
  const hubs: Record<string, Hub> = { head: hub("head_link", [0, 1.772, -0.064], BACK, 7, -1) };
  for (const [s, sx] of [["L", 1], ["R", -1]] as const) {
    const l = s.toLowerCase();
    hubs["shoulder" + s] = hub(`${l}_shoulder_link`, [sx * 0.212, 1.53, -0.06], BACK, 3, 1);
    hubs["elbow" + s] = hub(`${l}_bicep_link`, [sx * 0.222, 1.276, -0.063], BACK, 7, 1);
    hubs["chest" + s] = hub("torso_link", [sx * 0.082, 1.468, 0.012], FRONT, 2, 1);
  }
  // the PCA9685 in the head, above the head's breakout board: 62.5 x 25.4 mm, sixteen 3-pin outputs
  {
    const pca = mat(["breakouts"], { color: 0x34308a, roughness: 0.5 });
    const k = new Kit();
    k.box(pca, 0.0625, 0.0254, 0.0016);
    [0xe6c23a, 0xc0392b, 0x1b1c1f].forEach((color, row) => k.box(plain({ color, roughness: 0.55 }), 0.0486, 0.0024, 0.0062, 0, -0.0088 + row * 0.0026, 0.0039));
    k.box(black, 0.0068, 0.0096, 0.0014, -0.004, 0.0052, 0.0015);
    k.box(plain({ color: 0x2a6fd0, roughness: 0.5 }), 0.0078, 0.0076, 0.0085, 0.0205, 0.0072, 0.005);
    k.cyl(cap, 0.0042, 0.0085, "z", 0.0085, 0.0062, 0.005, 16);
    k.box(black, 0.0026, 0.0152, 0.0062, -0.0288, 0.002, 0.0039);
    mount(k.build(), "head_link", [0, 1.812, -0.064], BACK);
    // four wires between it and the breakout board below
    [0xe6c23a, 0x2f9e55, 0xb8322b, 0x1b1c1f].forEach((color, i) => {
      const x = 0.0288 + (i - 1.5) * 0.0004, y = 1.807 + i * 0.0026;
      tube(mat(["breakouts"], { color, roughness: 0.6 }), [new THREE.Vector3(x, y, -0.071), new THREE.Vector3(0.04, y - 0.012, -0.079), new THREE.Vector3(0.034, 1.782, -0.079), new THREE.Vector3(0.024, 1.777 + i * 0.0006, -0.0665)], 0.0007);
    });
  }
  /* a servo's three wires, from where they leave its case to the next free header on a breakout board */
  const lead = (from: THREE.Vector3, exit: THREE.Vector3, h: Hub) => {
    const i = h.next++;
    const spread = new THREE.Vector3().subVectors(h.pin(i, 1), from).cross(h.out);
    if (spread.lengthSq() < 1e-8) spread.set(1, 0, 0);
    spread.normalize();
    for (let j = 0; j < 3; j++) {
      const a = from.clone().addScaledVector(spread, (j - 1) * 0.0011), b = a.clone().addScaledVector(exit, 0.014);
      const e = h.pin(i, j), d = e.clone().addScaledVector(h.out, 0.011).addScaledVector(h.away, -0.006);
      const mid = b.clone().lerp(d, 0.5).addScaledVector(h.out, 0.004 + (i % 3) * 0.004);
      tube(leadMats[j], [a, b, mid, d, e], 0.00075);
    }
  };
  /* each breakout board's ribbon, back to a socket on the main board for its side */
  const run = (h: Hub, side: number, socket: keyof typeof SOCKETS, via: V3[]) => {
    const [out, up] = SOCKETS[socket], end = onBoard(side, out * 0.016, up);
    ribbon([h.plug, h.plug.clone().addScaledVector(h.away, 0.012).addScaledVector(h.out, 0.004), ...via.map(vec), end.clone().add(new THREE.Vector3(0, 0, -0.008)), end], h.out);
  };
  for (const [s, sx] of [["L", 1], ["R", -1]] as const) {
    run(hubs["shoulder" + s], sx, "topOut", [[sx * 0.2, 1.575, -0.072], [sx * 0.15, 1.565, -0.086], [sx * 0.112, 1.535, -0.1]]);
    run(hubs["elbow" + s], sx, "lowOut", [[sx * 0.228, 1.36, -0.07], [sx * 0.226, 1.46, -0.072], [sx * 0.185, 1.508, -0.082], [sx * 0.13, 1.498, -0.1]]);
    run(hubs["chest" + s], sx, "lowIn", [[sx * 0.105, 1.515, 0.014], [sx * 0.146, 1.5, -0.02], [sx * 0.142, 1.47, -0.064], [sx * 0.108, 1.455, -0.098], [sx * 0.07, 1.468, -0.104]]);
  }
  {
    const sx = HEAD_BOARD === "L" ? 1 : -1;
    run(hubs.head, sx, "topIn", [[sx * 0.01, 1.722, -0.078], [sx * 0.03, 1.665, -0.084], [sx * 0.05, 1.6, -0.1], [sx * 0.056, 1.545, -0.102]]);
  }

  /* ---- the battery: 6 V 12 Ah sealed lead-acid, 151 x 50 x 94 mm, under the boards ---- */
  {
    const shell = mat(["battery"], { color: 0x0d0e10, roughness: 0.42 }, 0.3);
    const lid = mat(["battery"], { color: 0x1d2024, roughness: 0.3 }, 0.3);
    const label = mat(["battery"], {
      roughness: 0.6,
      map: boardTexture(512, 232, (c) => {
        c.fillStyle = "#eceff2"; c.fillRect(0, 0, 512, 232);
        c.fillStyle = "#14171a";
        c.textAlign = "center";
        c.font = "700 92px sans-serif"; c.fillText("6V 12Ah", 256, 120);
        c.font = "600 26px sans-serif"; c.fillText("SEALED LEAD-ACID BATTERY", 256, 176);
        c.fillStyle = "#c0392b"; c.fillRect(0, 0, 512, 18);
      }),
    }, 0.4);
    const k = new Kit();
    k.box(shell, 0.151, 0.086, 0.05, 0, -0.004, 0.025);
    k.box(lid, 0.151, 0.008, 0.05, 0, 0.043, 0.025);
    k.box(label, 0.112, 0.05, 0.0006, 0, -0.006, 0.0503);
    for (const x of [-0.05, 0.05]) {
      k.box(plain({ color: x < 0 ? 0xc0392b : 0x1b1c1f, roughness: 0.5 }), 0.014, 0.003, 0.014, x, 0.0485, 0.025);
      k.box(silver, 0.0064, 0.009, 0.0012, x, 0.0545, 0.025);
    }
    for (const x of [-0.058, 0.058]) k.box(plain({ color: 0x7c848c, roughness: 0.6 }), 0.012, 0.098, 0.0012, x, 0, 0.0512); // straps
    mount(k.build(), "torso_link", [0, 1.357, -0.066], BACK);
    // power: red and black from the battery's terminals up to each board
    const red = mat(["battery"], { color: 0xc0392b, roughness: 0.55 }), dark = mat(["battery"], { color: 0x1b1c1f, roughness: 0.55 });
    const plus = new THREE.Vector3(0.05, 1.416, -0.091), minus = new THREE.Vector3(-0.05, 1.416, -0.091);
    for (const side of [-1, 1]) {
      const over = side * plus.x < 0 ? 0.012 : 0; // the wire that crosses to the far board arches over the battery
      tube(red, [plus, plus.clone().add(new THREE.Vector3(0, 0.012, -0.004)), new THREE.Vector3((plus.x + side * 0.078) / 2, 1.436 + over, -0.1 - over), onBoard(side, side > 0 ? 0.006 : -0.006, -0.036, 0.012)], 0.0015);
      const far = side * minus.x < 0 ? 0.016 : 0;
      tube(dark, [minus, minus.clone().add(new THREE.Vector3(0, 0.012, -0.004)), new THREE.Vector3((minus.x + side * 0.066) / 2, 1.432 + far, -0.1 - far), onBoard(side, side > 0 ? -0.006 : 0.006, -0.036, 0.012)], 0.0015);
    }
  }

  /* ---- the speaker, behind the round plate on the front of the belly ---- */
  {
    const cone = mat(["speaker"], { color: 0x23272c, roughness: 0.8, side: THREE.DoubleSide });
    const basket = mat(["speaker"], { color: 0x8f979f, roughness: 0.3, metalness: 1 });
    const k = new Kit();
    const profile = [[0.011, -0.016], [0.034, -0.003], [0.038, -0.001], [0.04, -0.003]].map(([r, z]) => new THREE.Vector2(r, z));
    const lathe = new THREE.LatheGeometry(profile, 48);
    lathe.rotateX(HALF);
    k.add(cone, lathe);
    const dust = new THREE.SphereGeometry(0.012, 24, 12, 0, Math.PI * 2, 0, HALF * 0.8);
    dust.rotateX(HALF);
    k.add(cone, dust, 0, 0, -0.02);
    const rim = new THREE.TorusGeometry(0.042, 0.0032, 10, 48);
    k.add(basket, rim, 0, 0, -0.002);
    k.cyl(basket, 0.024, 0.014, "z", 0, 0, -0.027, 32);
    for (let i = 0; i < 4; i++) k.cyl(silver, 0.002, 0.0025, "z", Math.cos(i * HALF + 0.785) * 0.042, Math.sin(i * HALF + 0.785) * 0.042, 0, 8);
    mount(k.build(), "top_stomach_link", [0, 1.242, 0.074]);
  }

  /* ---- a camera in each eye ---- */
  {
    const lens = mat(["cameras"], { color: 0x0c0f13, roughness: 0.25, metalness: 0.4 });
    const glass = mat(["cameras"], { color: 0x12314a, roughness: 0.05, metalness: 0.9 });
    const pcb = mat(["cameras"], { color: 0x1c7a4a, roughness: 0.5 });
    for (const x of [-0.033, 0.033]) {
      const k = new Kit();
      k.box(pcb, 0.024, 0.024, 0.0014, 0, 0, -0.0125);
      k.box(black, 0.0125, 0.0125, 0.006, 0, 0, -0.009);
      k.cyl(lens, 0.0068, 0.011, "z", 0, 0, -0.0035, 28);
      k.cyl(glass, 0.0046, 0.0008, "z", 0, 0, 0.0022, 28);
      k.box(gold, 0.012, 0.003, 0.0006, 0, -0.0105, -0.0116);
      mount(k.build(), "head_link", [x, 1.7925, 0.08]);
    }
  }

  /* ---- an actuator at every joint ----
     Local frame: the output shaft is +z through the origin, the case hangs below it and
     runs along +x; `tail` is where the lead leaves. Three bought sizes (the InMoov parts
     list's large, standard and micro servos) and one home-built gear-motor actuator. */
  const servoCase = mat(["servos"], { color: 0x16181b, roughness: 0.6 });
  const servoLabel = mat(["servos"], { color: accent, roughness: 0.5 });
  const servo = (L: number, W: number, H: number) => {
    const k = new Kit(), cx = L * 0.23;
    k.box(servoCase, L, W, H, cx, 0, -H / 2);
    k.box(servoCase, L * 1.28, W, H * 0.045, cx, 0, -H * 0.24); // mounting ears
    k.box(servoLabel, L * 0.5, W * 1.02, H * 0.3, cx, 0, -H * 0.62);
    k.cyl(servoCase, W * 0.44, H * 0.07, "z", 0, 0, H * 0.035);
    k.cyl(gold, W * 0.13, H * 0.12, "z", 0, 0, H * 0.12, 12);
    k.cyl(white, W * 0.48, H * 0.045, "z", 0, 0, H * 0.19);
    return { g: k.build(), tail: [cx + L / 2, 0, -H * 0.86] as V3 };
  };
  const gearbox = mat(["servos", "actuators"], { color: 0x3b4148, roughness: 0.45, metalness: 0.6 });
  const motor = mat(["servos", "actuators"], { color: 0xb9c0c7, roughness: 0.3, metalness: 1 });
  const bracket = mat(["servos", "actuators"], { color: 0xf2a93b, roughness: 0.55 });
  const homebuilt = () => {
    const k = new Kit();
    k.box(bracket, 0.046, 0.04, 0.003, 0.004, 0, -0.0015);               // printed mounting plate
    k.box(gearbox, 0.034, 0.03, 0.026, 0.004, 0, -0.016);                // worm gearbox
    k.cyl(motor, 0.0125, 0.038, "x", 0.04, 0, -0.016, 28);               // the motor, across the shaft
    k.cyl(black, 0.0105, 0.004, "x", 0.061, 0, -0.016, 28);
    k.box(bracket, 0.012, 0.012, 0.007, 0, 0, -0.0325);                  // position sensor under the shaft
    k.cyl(silver, 0.003, 0.012, "z", 0, 0, 0.006, 12);
    k.cyl(white, 0.012, 0.003, "z", 0, 0, 0.0115);
    return { g: k.build(), tail: [0.063, 0, -0.016] as V3 };
  };
  const LARGE: V3 = [0.066, 0.03, 0.058], STD: V3 = [0.041, 0.02, 0.043], MICRO: V3 = [0.023, 0.012, 0.027];
  // [what it drives, link it rides on, size, shaft position, shaft direction, case direction]
  const spots: [string, string, V3, V3, V3, V3][] = [
    ["waist_pan", "mid_stomach_link", LARGE, [-0.045, 1.152, 0.012], [0, 1, 0], [0, 0, -1]],
    ["waist_pan", "mid_stomach_link", LARGE, [0.045, 1.152, 0.012], [0, 1, 0], [0, 0, -1]],
    ["waist_roll", "top_stomach_link", LARGE, [-0.032, 1.268, 0.008], [0, 0, 1], [-1, 0, 0]],
    ["waist_roll", "top_stomach_link", LARGE, [0.032, 1.268, 0.008], [0, 0, 1], [1, 0, 0]],
    ["head_pan", "torso_link", LARGE, [0, 1.742, -0.032], [0, 1, 0], [0, 0, 1]],
    ["head_tilt", "torso_link", LARGE, [0, 1.62, -0.02], [0, 1, 0], [1, 0, 0]],
    ["head_roll", "torso_link", STD, [-0.04, 1.69, -0.036], [0, 0, -1], [0, -1, 0]],
    ["head_roll", "torso_link", STD, [0.04, 1.69, -0.036], [0, 0, -1], [0, -1, 0]],
    ["jaw", "head_link", STD, [-0.021, 1.8, -0.005], [-1, 0, 0], [0, 0, -1]],
    ["eyes_tilt", "head_link", MICRO, [0.0135, 1.802, 0.05], [1, 0, 0], [0, 0, -1]],
    ["eyes_pan", "head_link", MICRO, [0, 1.776, 0.05], [0, 1, 0], [0, 0, -1]],
  ];
  for (const [s, sx] of [["l", 1], ["r", -1]] as const) {
    spots.push(
      ["shoulder_out", "torso_link", LARGE, [sx * 0.143, 1.56, 0.004], [0, 0, 1], [-sx, 0, 0]],
      ["shoulder_lift", `${s}_shoulder_base_link`, LARGE, [sx * 0.158, 1.52, 0], [sx, 0, 0], [0, -1, 0]],
      ["upper_arm_roll", `${s}_shoulder_link`, LARGE, [sx * 0.221, 1.462, 0], [0, -1, 0], [0, 0, -1]],
      ["elbow_flex", `${s}_bicep_link`, LARGE, [sx * 0.25, 1.262, -0.014], [sx, 0, 0], [0, 1, 0]],
      ["wrist_roll", `${s}_forearm_link`, STD, [sx * 0.211, 0.95, -0.042], [0, -1, 0], [0, 0, 1]],
    );
    // five finger servos side by side in the forearm, pulling the tendons
    for (const [dx, y] of [[-0.027, 1.17], [0, 1.17], [0.027, 1.17], [-0.0135, 1.105], [0.0135, 1.105]])
      spots.push(["finger", `${s}_forearm_link`, STD, [sx * 0.22 + dx, y, -0.008], [0, 0, 1], [0, 1, 0]]);
  }
  /* the closest breakout board: head and neck to the head's, the waist to the chest's, the
     shoulder joints to the shoulder's, and the elbow, wrist and fingers to the elbow's */
  const hubFor = (drives: string, x: number) => {
    const s = x > 0 ? "L" : "R";
    if (/^(head|jaw|eyes)/.test(drives)) return hubs.head;
    if (/^waist/.test(drives)) return hubs["chest" + s];
    return hubs[(/^(shoulder|upper)/.test(drives) ? "shoulder" : "elbow") + s];
  };
  for (const [drives, link, size, pos, z, x] of spots) {
    const quat = basis(z, x), part = HOMEBUILT.includes(drives) ? homebuilt() : servo(...size);
    mount(part.g, link, pos, quat);
    lead(vec(part.tail).applyQuaternion(quat).add(vec(pos)), vec(x).normalize(), hubFor(drives, pos[0]));
  }
  mount(cables.build(), "torso_link", [0, 0, 0]);

  /* ---- where each part's pin sits ---- */
  const pin = (link: string, pos: V3, normal?: V3) => {
    const o = new THREE.Object3D();
    o.position.set(...pos);
    scene.add(o);
    o.updateMatrixWorld(true);
    (model.getObjectByName(link) ?? model).attach(o);
    // the facing side, moved into the anchor's own frame so it turns with the body
    const n = normal && vec(normal).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()).invert());
    return { o, normal: n || undefined };
  };
  const anchors: Hardware["anchors"] = {
    boards: pin("torso_link", [0, 1.56, -0.092], [0, 0, -1]),
    breakouts: pin("l_shoulder_link", [0.212, 1.556, -0.072]),
    battery: pin("torso_link", [-0.066, 1.325, -0.118], [0, 0, -1]),
    speaker: pin("top_stomach_link", [0, 1.242, 0.09], [0, 0, 1]),
    cameras: pin("head_link", [0, 1.83, 0.1], [0, 0, 1]),
    servos: pin("l_forearm_link", [0.22, 1.14, 0.03]),
    actuators: pin("r_shoulder_link", [-0.225, 1.5, 0.055]),
  };

  return {
    groups,
    anchors,
    glow: (id, k) => {
      HARDWARE.forEach((h) => lit[h].forEach((m) => { m.emissiveIntensity = 0; }));
      if (id) lit[id].forEach((m) => { m.emissiveIntensity = k * (m.userData.gain as number); });
    },
  };
}
