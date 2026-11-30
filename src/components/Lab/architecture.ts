/* The model inside the robot's head, drawn as what it is: a text-conditioned masked motion
   transformer, as in MMM-272 (see the site's own figure, /images/projects/mmm272.png).

     prompt -> CLIP (frozen) -> a sentence embedding and word embeddings
     motion tokens, all masked -> cross-attention to the words, then self-attention layers
     -> a prediction for every token; the confident ones are kept, the rest masked again
     -> repeat for a few passes -> VQ-VAE decoder (frozen) -> one 272-number pose per frame

   The animation plays one generation from start to finish and loops; choosing a prompt
   starts it again. It illustrates the procedure, it is not the model running.
   Units are the group's own: the scene scales the whole thing to fit inside the head. */
import * as THREE from "three";

export type Architecture = {
  group: THREE.Group;
  /** where the prompt's words feed in (the top of the CLIP block), in the group's units */
  inlet: THREE.Vector3;
  /** `since`: seconds since the prompt was chosen. `pose`: the current pose, for the read-out. `still`: hold the finished state. */
  update: (since: number, seed: number, pose: number[], still: boolean) => void;
  setTheme: (ink: number, dim: number) => void;
};

const SLOTS = 12;          // one sentence token, ten motion tokens, one end token
const MOTION = 10;
const PASSES = 6;
const X0 = -0.9, DX = 0.25, MID = X0 + ((SLOTS - 1) * DX) / 2;
const Y_IN = -1.4, Y_OUT = 0.72, Y_DEC = 1.16, Y_BARS = 1.42;
const LAYERS = [-0.95, -0.55, -0.15, 0.25]; // bottom up: cross-attention, then self-attention
const T_START = 0.9, T_PASS = 1.0, T_DONE = T_START + PASSES * T_PASS, PERIOD = T_DONE + 3.6;
const slotX = (i: number) => X0 + i * DX;
const ss = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
/* how many motion tokens have been kept after pass k: the cosine schedule masked models use */
const kept = (k: number) => (k < 0 ? 0 : Math.round(MOTION * (1 - Math.cos((Math.PI / 2) * Math.min(1, (k + 1) / PASSES)))));

export function buildArchitecture(font: string, accent: number): Architecture {
  const group = new THREE.Group();
  const inks: (THREE.MeshBasicMaterial | THREE.LineBasicMaterial)[] = [];
  const ink = <T extends THREE.MeshBasicMaterial | THREE.LineBasicMaterial>(m: T) => { inks.push(m); return m; };
  let dimColor = new THREE.Color(0x3a4048);
  const WARM = new THREE.Color(0xf2a93b); // everything that comes from the text
  const CODES = [0x4b9cd3, 0x8cc6ee, 0x2f7fb8, 0xbfe4ff, 0x64aede, 0x3d8ec8].map((c) => new THREE.Color(c));

  /* text is drawn white on clear and tinted by the material, so one set serves both themes */
  const texts = new Map<string, { tex: THREE.Texture; ratio: number }>();
  const text = (s: string) => {
    let t = texts.get(s);
    if (!t) {
      const cv = document.createElement("canvas");
      let c = cv.getContext("2d")!;
      c.font = `500 60px ${font}`;
      cv.width = Math.ceil(c.measureText(s).width) + 20; cv.height = 84;
      c = cv.getContext("2d")!;
      c.font = `500 60px ${font}`; c.fillStyle = "#fff"; c.textBaseline = "middle"; c.fillText(s, 10, 44);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      texts.set(s, (t = { tex, ratio: cv.width / cv.height }));
    }
    return t;
  };
  const label = (s: string, h: number, x: number, y: number, z = 0, align: -1 | 0 | 1 = -1, opacity = 0.9) => {
    const t = text(s), w = h * t.ratio;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), ink(new THREE.MeshBasicMaterial({ map: t.tex, transparent: true, opacity, depthWrite: false })));
    mesh.position.set(x - (align * w) / 2, y, z);
    mesh.renderOrder = 4;
    group.add(mesh);
    return mesh;
  };
  /* a see-through block with inked edges */
  const block = (geo: THREE.BufferGeometry, x: number, y: number, z = 0) => {
    const fill = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.1, depthWrite: false });
    const mesh = new THREE.Mesh(geo, fill);
    mesh.position.set(x, y, z);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), ink(new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 }))));
    group.add(mesh);
    return fill;
  };
  const path = (pts: [number, number, number][], opacity = 0.4) => {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...p))), ink(new THREE.LineBasicMaterial({ transparent: true, opacity })));
    group.add(line);
    return line;
  };

  /* ---- the text side: CLIP, and what it hands on ---- */
  const CLIP: [number, number] = [-1.5, 0.55];
  const clipFill = block(new THREE.BoxGeometry(0.72, 0.42, 0.42), CLIP[0], CLIP[1]);
  label("CLIP", 0.17, CLIP[0], CLIP[1] + 0.02, 0.22, 0);
  label("text encoder, frozen", 0.085, CLIP[0], CLIP[1] - 0.3, 0.22, 0, 0.7);
  const words = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial(), 4);
  const WORD_Y = (k: number) => -0.12 - k * 0.19;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  for (let k = 0; k < 4; k++) words.setMatrixAt(k, m4.makeTranslation(CLIP[0], WORD_Y(k), 0));
  group.add(words);
  label("word embeddings", 0.085, CLIP[0] + 0.12, WORD_Y(0) + 0.02, 0, -1, 0.7);
  path([[CLIP[0], CLIP[1] - 0.21, 0], [CLIP[0], WORD_Y(3) - 0.1, 0], [CLIP[0], LAYERS[0], 0], [MID - 1.58, LAYERS[0], 0]]); // keys and values into cross-attention
  path([[CLIP[0] - 0.22, CLIP[1] - 0.21, 0], [CLIP[0] - 0.22, Y_IN, 0], [slotX(0) - 0.14, Y_IN, 0]], 0.3);                 // the sentence embedding, to the first slot

  /* ---- the transformer: one layer of cross-attention to the words, then self-attention ---- */
  const layerFills = LAYERS.map((y) => block(new THREE.BoxGeometry(3.15, 0.26, 0.9), MID, y));
  LAYERS.forEach((y, i) => label(i === 0 ? "cross-attention, to the words" : "self-attention", 0.105, MID - 1.5, y, 0.46, -1, 0.8));
  const sweep = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.02, 0.95), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0, depthWrite: false }));
  group.add(sweep);
  // attention drawn as lines between token positions, inside whichever layer is working
  const LINKS = 14;
  const linkGeo = new THREE.BufferGeometry();
  linkGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(LINKS * 6), 3));
  const linkMat = new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0 });
  const links = new THREE.LineSegments(linkGeo, linkMat);
  links.frustumCulled = false;
  group.add(links);

  /* ---- the tokens: the row going in, and the predictions coming out ---- */
  const cube = new THREE.BoxGeometry(0.19, 0.19, 0.19);
  const rowIn = new THREE.InstancedMesh(cube, new THREE.MeshBasicMaterial(), SLOTS);
  const rowOut = new THREE.InstancedMesh(cube, new THREE.MeshBasicMaterial(), SLOTS);
  group.add(rowIn, rowOut);
  label("motion tokens: all masked at first", 0.095, slotX(1) - 0.1, Y_IN - 0.22, 0, -1, 0.75);
  label("keep the sure ones, mask the rest again", 0.085, slotX(1) - 0.1, Y_OUT - 0.25, 0.46, -1, 0.75);
  const passes = Array.from({ length: PASSES }, (_, i) => text(`pass ${i + 1} of ${PASSES}`));
  const passLabel = label(`pass 1 of ${PASSES}`, 0.105, slotX(SLOTS - 1) + 0.1, Y_OUT - 0.26, 0.46, 1, 0.95);
  // back round for the next pass
  path([[slotX(SLOTS - 1) + 0.14, Y_OUT, 0], [slotX(SLOTS - 1) + 0.3, Y_OUT, 0], [slotX(SLOTS - 1) + 0.3, Y_IN, 0], [slotX(SLOTS - 1) + 0.14, Y_IN, 0]], 0.3);

  /* ---- the decoder, and the poses it writes ---- */
  const trap = new THREE.Shape([new THREE.Vector2(-0.8, -0.17), new THREE.Vector2(0.8, -0.17), new THREE.Vector2(1.25, 0.17), new THREE.Vector2(-1.25, 0.17)]);
  const decGeo = new THREE.ExtrudeGeometry(trap, { depth: 0.5, bevelEnabled: false });
  decGeo.translate(0, 0, -0.25);
  const decFill = block(decGeo, MID, Y_DEC);
  label("VQ-VAE decoder, frozen", 0.105, MID, Y_DEC, 0.26, 0, 0.85);
  const BARS = 28;
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 1, 0.045), new THREE.MeshBasicMaterial({ color: accent }), BARS);
  group.add(bars);
  label("272 numbers per frame", 0.085, MID + 1.25, Y_BARS + 0.44, 0, 1, 0.7);

  /* the order tokens are settled in, different for each prompt */
  const orderFor = (seed: number) => {
    const o = Array.from({ length: MOTION }, (_, i) => i + 1);
    let s = 9301 + seed * 7919;
    for (let i = o.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [o[i], o[j]] = [o[j], o[i]]; }
    return o;
  };
  const place = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, size: number) => { m4.compose(v.set(x, y, 0), q.identity(), sc.setScalar(Math.max(0.0001, size))); mesh.setMatrixAt(i, m4); };
  const barH = new Float32Array(BARS).fill(0.02);

  const update: Architecture["update"] = (since, seed, pose, still) => {
    const tau = still ? T_DONE + 2 : since % PERIOD;
    const order = orderFor(seed);
    const p = (tau - T_START) / T_PASS, pass = Math.min(PASSES - 1, Math.floor(p)), f = p - pass; // which pass, and how far through it
    const running = tau >= T_START && tau < T_DONE, done = tau >= T_DONE;
    const settled = new Set<number>(), fresh = new Set<number>(), unsure = new Set<number>();
    if (done) order.forEach((i) => settled.add(i));
    else if (running) {
      order.slice(0, kept(pass - 1)).forEach((i) => settled.add(i));
      if (f > 0.62) { order.slice(kept(pass - 1), kept(pass)).forEach((i) => fresh.add(i)); order.slice(kept(pass), kept(pass) + 2).forEach((i) => unsure.add(i)); }
    }
    // CLIP wakes as the words arrive; the sentence token goes to its slot
    const arrive = ss((tau - 0.1) / 0.6);
    clipFill.opacity = 0.1 + 0.28 * Math.max(0, 1 - Math.abs(tau - 0.45) / 0.45) + (still ? 0 : 0.02 * Math.sin(since * 2));
    for (let k = 0; k < 4; k++) words.setColorAt(k, col.copy(dimColor).lerp(WARM, ss((tau - 0.25 - k * 0.08) / 0.3)));
    if (words.instanceColor) words.instanceColor.needsUpdate = true;

    // the row going in
    for (let i = 0; i < SLOTS; i++) {
      let x = slotX(i), y = Y_IN, size = 1;
      if (i === 0) { // the sentence embedding drops down from CLIP, then slides across
        const a = ss((tau - 0.3) / 0.6);
        x = a < 0.5 ? CLIP[0] - 0.22 : CLIP[0] - 0.22 + (slotX(0) - (CLIP[0] - 0.22)) * (a - 0.5) * 2;
        y = a < 0.5 ? CLIP[1] - 0.3 + (Y_IN - (CLIP[1] - 0.3)) * a * 2 : Y_IN;
        size = arrive;
        col.copy(WARM);
      } else if (i === SLOTS - 1) col.copy(dimColor).lerp(CODES[2], 0.35); // the end token
      else if (settled.has(i) || (fresh.has(i) && f > 0.9)) col.copy(CODES[(i * 5 + seed) % CODES.length]);
      else col.copy(dimColor);
      place(rowIn, i, x, y, size);
      rowIn.setColorAt(i, col);
    }
    // the predictions coming out; at the end they rise into the decoder
    const lift = ss((tau - T_DONE - 0.1) / 0.8);
    for (let i = 0; i < SLOTS; i++) {
      let size = 0;
      if (i > 0 && i < SLOTS - 1) {
        if (done) { size = 1 - lift; col.copy(CODES[(i * 5 + seed) % CODES.length]); } // they shrink away into the decoder
        else if (settled.has(i)) { size = 0.82; col.copy(CODES[(i * 5 + seed) % CODES.length]); }
        else if (fresh.has(i)) { size = ss((f - 0.62) / 0.12); col.copy(CODES[(i * 5 + seed) % CODES.length]); }
        else if (unsure.has(i)) { size = 0.7 * ss((f - 0.62) / 0.12) * (1 - ss((f - 0.82) / 0.14)); col.copy(dimColor).lerp(CODES[3], 0.45); } // guessed, not trusted, dropped
      }
      place(rowOut, i, slotX(i) + (MID - slotX(i)) * 0.45 * lift, Y_OUT + (Y_DEC - Y_OUT) * lift, size);
      rowOut.setColorAt(i, col);
    }
    for (const row of [rowIn, rowOut]) { row.instanceMatrix.needsUpdate = true; if (row.instanceColor) row.instanceColor.needsUpdate = true; }
    words.instanceMatrix.needsUpdate = true;

    // one pass: a front moves up through the layers, and the layer it is in lights up
    const up = running ? ss(f / 0.6) : 0, y = Y_IN + (Y_OUT - Y_IN) * up;
    const sweeping = running && f < 0.62;
    (sweep.material as THREE.MeshBasicMaterial).opacity = sweeping ? 0.5 * Math.sin(Math.PI * Math.min(1, f / 0.62)) : 0;
    sweep.position.set(MID, y, 0);
    let active = -1;
    LAYERS.forEach((ly, i) => {
      const near = sweeping ? Math.max(0, 1 - Math.abs(y - ly) / 0.28) : 0;
      if (near > 0.2 && (active < 0 || near > 0.5)) active = i;
      layerFills[i].opacity = 0.09 + 0.3 * near;
    });
    const arr = linkGeo.attributes.position.array as Float32Array;
    if (active >= 0) {
      const ly = LAYERS[active];
      let s = 1 + pass * 131 + active * 17 + seed * 7;
      const rnd = () => ((s = (s * 16807) % 2147483647) % 1000) / 1000;
      for (let k = 0; k < LINKS; k++) {
        const b = 1 + Math.floor(rnd() * MOTION);
        // cross-attention reaches from the words; self-attention from one token to another
        const fromWords = active === 0;
        const ax = fromWords ? MID - 1.58 : slotX(Math.floor(rnd() * SLOTS)), ay = ly - (fromWords ? 0 : 0.12);
        arr.set([ax, ay, fromWords ? (rnd() - 0.5) * 0.5 : 0, slotX(b), ly + 0.12, 0], k * 6);
      }
      linkGeo.attributes.position.needsUpdate = true;
      linkMat.opacity = 0.75 * Math.max(0, 1 - Math.abs(y - ly) / 0.28);
    } else linkMat.opacity = 0;
    if (running) (passLabel.material as THREE.MeshBasicMaterial).map = passes[pass].tex;
    (passLabel.material as THREE.MeshBasicMaterial).opacity = running ? 0.95 : done ? 0.4 : 0;

    // the decoder takes the finished tokens and writes poses: the bars are the live pose vector
    const out = ss((tau - T_DONE - 0.7) / 0.6);
    decFill.opacity = 0.1 + 0.3 * Math.max(0, 1 - Math.abs(tau - T_DONE - 0.8) / 0.6) + 0.06 * out;
    for (let i = 0; i < BARS; i++) {
      const val = pose.length ? Math.abs(pose[i % pose.length]) * (0.55 + 0.45 * Math.sin(i * 1.7)) : 0;
      barH[i] += (0.02 + out * Math.min(0.3, 0.03 + val * 0.2) - barH[i]) * 0.3;
      m4.compose(v.set(MID - 1.2 + (i / (BARS - 1)) * 2.4, Y_BARS + barH[i] / 2, 0), q.identity(), sc.set(1, barH[i], 1));
      bars.setMatrixAt(i, m4);
    }
    bars.instanceMatrix.needsUpdate = true;
  };

  return {
    group,
    inlet: new THREE.Vector3(CLIP[0], CLIP[1] + 0.21, 0),
    update,
    setTheme: (inkColor, dim) => { inks.forEach((m) => m.color.set(inkColor)); dimColor = new THREE.Color(dim); },
  };
}
