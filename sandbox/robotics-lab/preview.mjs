import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const three = dirname(createRequire(import.meta.url).resolve("three"));
const files = new Map([
  ["/", [join(root, "index.html"), "text/html"]],
  ["/style.css", [join(root, "style.css"), "text/css"]],
  ["/mark.svg", [join(root, "mark.svg"), "image/svg+xml"]],
  ["/main.mjs", [join(root, "main.mjs"), "text/javascript"]],
  ["/simulation.mjs", [join(root, "simulation.mjs"), "text/javascript"]],
  ["/arm.mjs", [join(root, "arm.mjs"), "text/javascript"]],
  ["/signal.mjs", [join(root, "signal.mjs"), "text/javascript"]],
  ["/arm-poster.webp", [join(root, "arm-poster.webp"), "image/webp"]],
  ["/signal-poster.webp", [join(root, "signal-poster.webp"), "image/webp"]],
  ["/vendor/three.module.min.js", [join(three, "three.module.min.js"), "text/javascript"]],
]);

const port = Number(process.argv[2] ?? 4173);
createServer((request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }

  const route = files.get(request.url.split("?")[0]);
  if (!route) {
    response.writeHead(404).end("Page not found");
    return;
  }

  const [file, type] = route;
  const stream = createReadStream(file);
  stream.on("error", () => response.writeHead(404).end("File not found"));
  stream.on("open", () => {
    response.writeHead(200, {
      "Content-Type": type,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    });

    if (request.method === "HEAD") {
      stream.destroy();
      response.end();
    } else {
      stream.pipe(response);
    }
  });
}).listen(port, "127.0.0.1", () => {
  console.log(`Motion Lab sandbox: http://127.0.0.1:${port}/`);
});
