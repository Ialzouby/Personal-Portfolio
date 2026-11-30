import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const buildTools = require("next/dist/compiled/webpack/webpack");
const root = fileURLToPath(new URL(".", import.meta.url));
const output = await mkdtemp(join(tmpdir(), "motion-lab-"));
buildTools.init();

const compiler = buildTools.webpack({
  context: root,
  mode: "production",
  entry: "./main.mjs",
  output: { path: output, filename: "motion-lab.js" },
  resolve: { alias: { three: join(dirname(require.resolve("three")), "three.module.min.js") } },
  optimization: { minimize: false },
  performance: { hints: false },
});

try {
  await new Promise((resolve, reject) => {
    compiler.run((error, stats) => {
      if (error) reject(error);
      else if (stats.hasErrors()) reject(new Error(stats.toString({ all: false, errors: true })));
      else resolve();
    });
  });

  const [template, css, mark, script, license] = await Promise.all([
    readFile(join(root, "index.html"), "utf8"),
    readFile(join(root, "style.css"), "utf8"),
    readFile(join(root, "mark.svg")),
    readFile(join(output, "motion-lab.js"), "utf8"),
    readFile(join(dirname(require.resolve("three")), "../LICENSE"), "utf8"),
  ]);
  const posters = ["arm-poster.webp", "signal-poster.webp"];
  const images = await Promise.all(posters.map((name) => readFile(join(root, name))));
  const style = posters.reduce((stylesheet, name, index) =>
    stylesheet.replace(`url("./${name}")`, `url("data:image/webp;base64,${images[index].toString("base64")}")`), css);
  const page = template
    .replaceAll("./mark.svg", `data:image/svg+xml;base64,${mark.toString("base64")}`)
    .replace('<link rel="stylesheet" href="./style.css">', () => `<style>\n${style}\n</style>`)
    .replace(/<script type="importmap">.*?<\/script>\s*/, "")
    .replace('<script type="module" src="./main.mjs"></script>', () =>
      `\n  <!-- Three.js MIT license\n${license}  -->\n  <script defer type="module">\n${script.replace(/<\/script/gi, "<\\/script")}\n  </script>`);

  const filename = join(root, "Motion Lab.html");
  await writeFile(filename, page);
  console.log(filename);
} finally {
  await new Promise((resolve, reject) => compiler.close((error) => error ? reject(error) : resolve()));
  await rm(output, { recursive: true, force: true });
}
