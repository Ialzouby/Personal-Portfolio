import * as THREE from "three";

const TILE = 0.6;

export function foamMaterials(edgeGrain: THREE.MeshStandardMaterialParameters) {
  const size = 512;
  const heights = new Float32Array(size * size);
  const tread = new Float32Array(size * size);
  const cells = 10;
  let seed = 13;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) * cells / size, v = (y + 0.5) * cells / size;
      const a = u % 1 - 0.5, b = (v % 1 - 0.5) * ((Math.floor(u) + Math.floor(v)) % 2 ? -1 : 1);
      const distance = Math.hypot((a + b) / 0.72, (a - b) / 0.22);
      const lug = 1 - THREE.MathUtils.smoothstep(distance, 0.48, 1.02);
      const i = y * size + x;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      tread[i] = lug;
      heights[i] = 2.3 * lug + 0.045 * (seed / 4294967296 - 0.5);
    }
  }

  const color = new Uint8Array(size * size * 4), normal = new Uint8Array(color.length);
  const height = (x: number, y: number) => heights[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x, p = i * 4;
      const dx = height(x - 1, y) - height(x + 1, y);
      const dy = height(x, y - 1) - height(x, y + 1);
      const length = Math.hypot(dx, dy, 1);
      normal[p] = (dx / length * 0.5 + 0.5) * 255;
      normal[p + 1] = (dy / length * 0.5 + 0.5) * 255;
      normal[p + 2] = (0.5 / length + 0.5) * 255;
      normal[p + 3] = color[p + 3] = 255;
      const mottling = Math.sin(x / size * Math.PI * 6) * Math.cos(y / size * Math.PI * 8);
      color[p] = color[p + 1] = color[p + 2] = 209 + 23 * tread[i] + 9 * mottling + 135 * (heights[i] - 2.3 * tread[i]);
    }
  }

  const texture = (pixels: Uint8Array<ArrayBuffer>, colorSpace: THREE.ColorSpace = THREE.NoColorSpace) => {
    const map = new THREE.DataTexture(pixels, size, size);
    map.colorSpace = colorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = 8;
    map.needsUpdate = true;
    return map;
  };
  const face = new THREE.MeshStandardMaterial({ color: 0x292d30, roughness: 0.86, map: texture(color, THREE.SRGBColorSpace), normalMap: texture(normal) });
  const edge = new THREE.MeshStandardMaterial({ ...edgeGrain, color: 0x282b2d, roughness: 0.99 });
  return [face, edge];
}

function tileGeometry(flat: number, depth: number) {
  const shape = new THREE.Shape();
  const corners = [[0, 0], [TILE, 0], [TILE, TILE], [0, TILE]];
  shape.moveTo(0, 0);
  for (let side = 0; side < 4; side++) {
    const [x, y] = corners[side], [endX, endY] = corners[(side + 1) % 4];
    const dx = endX - x, dy = endY - y;
    if (!(flat & (1 << side))) {
      // Opposite sides use the same profile in reverse, so a tab meets a matching socket.
      const sign = side === 1 || side === 2 ? 1 : -1;
      const point = (along: number, out: number) => shape.lineTo(x + dx * along + dy * out * sign, y + dy * along - dx * out * sign);
      for (const center of [0.29, 0.71]) {
        point(center - 0.071, 0);
        point(center - 0.091, 0.052);
        point(center - 0.070, 0.078);
        point(center + 0.070, 0.078);
        point(center + 0.091, 0.052);
        point(center + 0.071, 0);
      }
    }
    shape.lineTo(endX, endY);
  }
  const bevel = 0.0031;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -0.0048, bevelSegments: 1,
  });
  const uv = geometry.attributes.uv;
  const caps = geometry.groups[0];
  for (let i = caps.start; i < caps.start + caps.count; i++) uv.setXY(i, uv.getX(i) / TILE, uv.getY(i) / TILE);
  // Lay the finished face on the scene's mounting plane. The foam projects from the substrate behind it.
  geometry.translate(0, 0, bevel - depth);
  return geometry;
}

export function foamSurface(width: number, height: number, depth: number, materials: THREE.Material[]) {
  const group = new THREE.Group();
  const cols = Math.round(width / TILE), rows = Math.round(height / TILE);
  const w = width / cols, h = height / rows;
  const batches = new Map<number, [number, number][]>();
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const flat = (row === 0 ? 1 : 0) | (col === cols - 1 ? 2 : 0) | (row === rows - 1 ? 4 : 0) | (col === 0 ? 8 : 0);
      if (!batches.has(flat)) batches.set(flat, []);
      batches.get(flat)!.push([col, row]);
    }
  }

  const matrix = new THREE.Matrix4().makeScale(w / TILE, h / TILE, 1);
  const tint = new THREE.Color();
  for (const [flat, cells] of batches) {
    const tiles = new THREE.InstancedMesh(tileGeometry(flat, depth), materials, cells.length);
    tiles.receiveShadow = true;
    for (const [i, [col, row]] of cells.entries()) {
      const variation = col * 137 + row * 73 + col * row * 29;
      const compression = depth > 0.02 ? (variation % 5) * 0.00095 : 0;
      matrix.makeScale(w / TILE, h / TILE, 1 - compression / depth);
      matrix.setPosition(col * w - width / 2, row * h - height / 2, -compression);
      tiles.setMatrixAt(i, matrix);
      tiles.setColorAt(i, tint.setScalar(0.84 + (variation % 19) / 85));
    }
    group.add(tiles);
  }

  const backing = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ color: 0x090a0b, roughness: 1 }));
  backing.receiveShadow = true;
  backing.position.z = -depth;
  group.add(backing);
  return group;
}
