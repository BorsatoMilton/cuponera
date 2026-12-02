import fs from "node:fs";
import path from "node:path";

const src = path.join(
  process.cwd(),
  "node_modules",
  "maplibre-gl",
  "dist",
  "maplibre-gl-csp-worker.js"
);
const publicDir = path.join(process.cwd(), "public");
const dst = path.join(publicDir, "maplibre-gl-csp-worker.js");

if (fs.existsSync(src)) {
  fs.mkdirSync(publicDir, { recursive: true });
  fs.copyFileSync(src, dst);
}
