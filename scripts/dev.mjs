#!/usr/bin/env node
/**
 * Sobe o site (:3000) e o backoffice (:3001) juntos, em Windows, Mac ou Linux.
 * Ctrl+C encerra os dois.
 */
import { spawn } from "node:child_process";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const apps = [
  { name: "site ", ws: "@smartsummit/site", color: "\x1b[36m" },
  { name: "admin", ws: "@smartsummit/admin", color: "\x1b[35m" },
];
const children = apps.map(({ name, ws, color }) => {
  const child = spawn(npm, ["run", "dev", "-w", ws], { shell: process.platform === "win32", env: process.env });
  const tag = `${color}[${name}]\x1b[0m `;
  const pipe = (stream, out) => stream.on("data", (b) => out.write(b.toString().replace(/^(?=.)/gm, tag)));
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on("exit", (code) => { if (code) console.error(`${tag}parou (código ${code}).`); stopAll(); });
  return child;
});
let stopping = false;
function stopAll() {
  if (stopping) return;
  stopping = true;
  for (const c of children) if (!c.killed) c.kill();
  setTimeout(() => process.exit(0), 500);
}
process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);
console.log("Site: http://localhost:3000   Backoffice: http://localhost:3001   (Ctrl+C para parar)");
