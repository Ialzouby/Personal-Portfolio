import * as THREE from "three";

/* three's toCreasedNormals, made quick enough for a phone: every corner takes the average of the
   faces that meet at its spot and turn less than the crease angle from its own. The printed parts
   are mostly flat, so at any spot many faces point the same way; three compares every face with
   every other, and this compares each direction once. The result looks the same. */
export function creasedNormals(geometry: THREE.BufferGeometry, creaseAngle: number) {
  const creaseDot = Math.cos(creaseAngle), grid = (1 + 1e-10) * 1e2;
  const result = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = result.attributes.position, faces = Math.floor(pos.count / 3);
  const P = new Float64Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { P[i * 3] = pos.getX(i); P[i * 3 + 1] = pos.getY(i); P[i * 3 + 2] = pos.getZ(i); }
  // whole steps, each within +-65536, packed into one number
  const pack = (x: number, y: number, z: number, step: number) =>
    (Math.trunc(x * step) + 65536) * 17179869184 + (Math.trunc(y * step) + 65536) * 131072 + (Math.trunc(z * step) + 65536);

  const spots = new Map<number, Map<number, number>>(); // spot -> direction -> its entry below
  const sum: number[] = []; // per entry: the added-up normals of the faces that share the direction
  const members: number[][] = []; // per spot, its entries
  const memberOf = new Map<number, number[]>();
  const entry = new Int32Array(faces * 3);
  for (let f = 0; f < faces; f++) {
    const a = f * 9, b = a + 3, c = a + 6;
    const ux = P[c] - P[b], uy = P[c + 1] - P[b + 1], uz = P[c + 2] - P[b + 2];
    const vx = P[a] - P[b], vy = P[a + 1] - P[b + 1], vz = P[a + 2] - P[b + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    x *= s; y *= s; z *= s;
    const direction = pack(x + 2, y + 2, z + 2, 1000);
    for (let n = 0; n < 3; n++) {
      const i = f * 9 + n * 3, key = pack(P[i], P[i + 1], P[i + 2], grid);
      let at = spots.get(key);
      if (!at) { at = new Map(); spots.set(key, at); const list: number[] = []; members.push(list); memberOf.set(key, list); }
      let e = at.get(direction);
      if (e === undefined) { e = sum.length / 3; at.set(direction, e); sum.push(0, 0, 0); memberOf.get(key)!.push(e); }
      sum[e * 3] += x; sum[e * 3 + 1] += y; sum[e * 3 + 2] += z;
      entry[f * 3 + n] = e;
    }
  }

  const unit = new Float64Array(sum.length), smooth = new Float32Array(sum.length);
  for (let e = 0; e < sum.length; e += 3) {
    const s = 1 / (Math.sqrt(sum[e] ** 2 + sum[e + 1] ** 2 + sum[e + 2] ** 2) || 1);
    unit[e] = sum[e] * s; unit[e + 1] = sum[e + 1] * s; unit[e + 2] = sum[e + 2] * s;
  }
  for (const list of members) for (const own of list) {
    const o = own * 3, nx = unit[o], ny = unit[o + 1], nz = unit[o + 2];
    let x = 0, y = 0, z = 0;
    for (const other of list) {
      const k = other * 3;
      if (nx * unit[k] + ny * unit[k + 1] + nz * unit[k + 2] > creaseDot) { x += sum[k]; y += sum[k + 1]; z += sum[k + 2]; }
    }
    const s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    smooth[o] = x * s; smooth[o + 1] = y * s; smooth[o + 2] = z * s;
  }

  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < entry.length; i++) { const e = entry[i] * 3; out[i * 3] = smooth[e]; out[i * 3 + 1] = smooth[e + 1]; out[i * 3 + 2] = smooth[e + 2]; }
  result.setAttribute("normal", new THREE.BufferAttribute(out, 3));
  return result;
}
