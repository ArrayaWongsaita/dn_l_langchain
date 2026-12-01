// pnpm lesson 01  (หรือ pnpm lesson lessons/01-axios-call)
// 1) เปิด lesson.ts ของบท  2) รันตัวอย่างที่ให้มา (เรียก API จริง)  3) ตรวจแบบฝึกหัดจาก lesson.test.ts
import { existsSync, readdirSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadError, runExercises } from "../src/lib/lesson.ts";

const arg = process.argv[2];
if (!arg) {
  console.log("วิธีใช้: pnpm lesson 01   (เลขบท 2 หลัก)");
  process.exit(1);
}

function findFolder(input: string): string {
  if (/^\d{1,2}$/.test(input)) {
    const nn = input.padStart(2, "0");
    const hit = existsSync("lessons") ? readdirSync("lessons").find((name) => name.startsWith(`${nn}-`)) : undefined;
    if (!hit) {
      console.log(`ไม่พบโฟลเดอร์ของบท ${nn} ใน lessons/`);
      process.exit(1);
    }
    return resolve("lessons", hit);
  }
  return resolve(input);
}

const dir = findFolder(arg);
const lessonFile = join(dir, "lesson.ts");
const checkFile = join(dir, "lesson.test.ts");
console.log(`▶ ${basename(dir)}\n`);

let lesson: { example?: () => unknown };
try {
  lesson = await import(pathToFileURL(lessonFile).href);
} catch (error) {
  loadError(error, lessonFile);
}

if (typeof lesson.example === "function") {
  console.log("— ตัวอย่างที่ให้มา (รันจริง) —");
  try {
    await lesson.example();
  } catch (error) {
    console.log(`⚠️ ตัวอย่างรันไม่สำเร็จ: ${String((error as Error)?.message ?? error).split("\n")[0]}`);
    console.log("   (ถ้าเป็นเรื่อง limit รอสักครู่แล้วรันใหม่)");
  }
}

await import(pathToFileURL(checkFile).href);
process.exit(await runExercises());
