// pnpm lessons — รันทุกบทตามลำดับ แล้วสรุปว่าบทไหนมี ❌
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";

const folders = readdirSync("lessons", { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^\d{2}-/.test(d.name))
  .map((d) => d.name)
  .sort();

if (folders.length === 0) {
  console.log("ยังไม่มีบทใน lessons/");
  process.exit(0);
}

const bad: string[] = [];
for (const name of folders) {
  const result = spawnSync("pnpm", ["lesson", name.slice(0, 2)], { stdio: "inherit" });
  if (result.status !== 0) bad.push(name);
  console.log("");
}
console.log(bad.length === 0 ? `ทุกบท (${folders.length}) ไม่มี ❌` : `บทที่มี ❌: ${bad.join(", ")}`);
process.exit(bad.length === 0 ? 0 : 1);
