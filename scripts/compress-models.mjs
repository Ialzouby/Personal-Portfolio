/* Writes a Brotli copy of every 3D model in public/models to public/models-br (same names).
   next.config.mjs serves the copy to browsers that accept Brotli, which unpack it themselves:
   the model is byte for byte the same, at under half the download. Runs before every build. */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const from = join(root, "models"), to = join(root, "models-br");
const models = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? models(join(dir, e.name)) : /\.(glb|bin|gltf)$/.test(e.name) ? [join(dir, e.name)] : []));

const wanted = new Set();
let before = 0, after = 0;
for (const file of models(from)) {
  const out = join(to, relative(from, file));
  wanted.add(out);
  if (!existsSync(out) || statSync(out).mtimeMs < statSync(file).mtimeMs) {
    const raw = readFileSync(file);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }));
  }
  before += statSync(file).size;
  after += statSync(out).size;
}
if (existsSync(to)) for (const out of models(to)) if (!wanted.has(out)) rmSync(out);
console.log(`models: ${wanted.size} files, ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`);
