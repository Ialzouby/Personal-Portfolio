import * as THREE from "three";

export function workshopFinishes() {
  // A repeatable microtexture supplies both the relief and the variation in sheen.
  function finish(bumpScale: number, profile: (x: number, y: number, noise: number) => number) {
    const size = 128;
    const pixels = new Uint8Array(size * size * 4);
    let seed = 37;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const height = profile(x / size, y / size, seed / 4294967296 - 0.5);
        const level = Math.round(255 * THREE.MathUtils.clamp(height, 0, 1));
        const i = (y * size + x) * 4;
        pixels[i] = pixels[i + 1] = pixels[i + 2] = level;
        pixels[i + 3] = 255;
      }
    }
    const map = new THREE.DataTexture(pixels, size, size);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return { bumpMap: map, bumpScale, roughnessMap: map };
  }

  const wave = (position: number) => Math.sin(Math.PI * 2 * position);
  // Tile the control points so the paint has no visible boundary at the texture repeat.
  const paintGrid = Array.from({ length: 64 }, (_, i) => ((Math.imul(i + 73, 1274126177) >>> 14) % 113) / 112);
  const paintTexture = (x: number, y: number, n: number) => {
    const tx = x * 8, ty = y * 8;
    const col = Math.floor(tx), row = Math.floor(ty);
    const fx = THREE.MathUtils.smoothstep(tx - col, 0, 1), fy = THREE.MathUtils.smoothstep(ty - row, 0, 1);
    const cell = (dx: number, dy: number) => paintGrid[((row + dy) % 8) * 8 + (col + dx) % 8];
    const upper = THREE.MathUtils.lerp(cell(0, 0), cell(1, 0), fx);
    const lower = THREE.MathUtils.lerp(cell(0, 1), cell(1, 1), fx);
    return 0.84 + 0.09 * THREE.MathUtils.lerp(upper, lower, fy) + 0.12 * n;
  };
  return {
    paint: finish(0.0016, paintTexture),
    powderCoat: finish(0.0012, (x, y, n) => 0.82 + 0.04 * wave(9 * x + 5 * y) + 0.27 * n),
    aluminum: finish(0.001, (x, y, n) => 0.78 + 0.12 * wave(31 * y + 0.13 * wave(2 * x)) + 0.07 * wave(13 * y) + 0.12 * n),
    galvanized: finish(0.0018, (x, y, n) => 0.77 + 0.09 * wave(5 * x + 9 * y) * wave(7 * x - 4 * y) + 0.24 * n),
    plastic: finish(0.001, (_x, _y, n) => 0.82 + 0.32 * n),
    rubber: finish(0.0015, (x, y, n) => 0.88 + 0.08 * wave(13 * x + 7 * y) * wave(11 * x - 9 * y) + 0.24 * n),
    paper: finish(0.0005, (x, y, n) => 0.91 + 0.07 * wave(15 * x - 23 * y) + 0.14 * n),
    weave: finish(0.001, (x, y, n) => 0.76 + 0.17 * wave(16 * x) * wave(48 * y) + 0.12 * n),
    filament: finish(0.001, (x, y, n) => 0.81 + 0.18 * wave(27 * y + x) + 0.08 * n),
    plywoodEdge: finish(0.0018, (x, y, n) => 0.69 + 0.145 * wave(6 * y + 0.09 * wave(3 * x)) + 0.06 * wave(7 * x + 36 * y) + 0.18 * n),
  };
}
