// Unpacks source.tar.gz into the current folder at build time.
// Render runs this before npm install. Node only, no extra tools.

import { gunzipSync } from "node:zlib";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, normalize } from "node:path";

const file = process.argv[2] ?? "source.tar.gz";
const data = gunzipSync(readFileSync(file));
let off = 0;
let count = 0;

while (off + 512 <= data.length) {
  const head = data.subarray(off, off + 512);
  if (head.every((b) => b === 0)) break;

  const name = head.subarray(0, 100).toString("utf8").replace(/\0[\s\S]*$/, "");
  const sizeText = head.subarray(124, 136).toString("ascii").replace(/\0[\s\S]*$/, "").trim();
  const size = parseInt(sizeText || "0", 8);
  const type = head.subarray(156, 157).toString("ascii");

  off += 512;
  const body = data.subarray(off, off + size);
  off += Math.ceil(size / 512) * 512;

  if (!name || name.startsWith("pax_global_header")) continue;

  const safe = normalize(name).replace(/^\.\//, "").replace(/^\/+/, "");
  if (!safe || safe.includes("..")) continue;

  if (type === "5") {
    mkdirSync(safe, { recursive: true });
    continue;
  }
  if (type !== "0" && type !== "") continue;

  mkdirSync(dirname(safe), { recursive: true });
  writeFileSync(safe, body);
  count += 1;
}

console.log(`Unpacked ${count} files from ${file}.`);
