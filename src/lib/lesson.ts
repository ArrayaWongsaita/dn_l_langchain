// ตัวช่วยของ "ตัวตรวจ" ทุกบท (lesson.test.ts) ผู้เรียนไม่ต้องเปิดไฟล์นี้
// ผลที่พิมพ์: ✅ ผ่าน · 📝 ยังไม่ได้ทำ (ไม่ใช่ error) · ❌ ยังไม่ถูก พร้อมเหตุผลบรรทัดเดียว

import { readFileSync } from "node:fs";

/** โยนจาก todo() ใน stub ของแบบฝึกหัดที่ยังไม่ได้เขียน */
export class TodoError extends Error {}
/** โยนจากตัวตรวจเมื่อคำตอบยังไม่ถูก ข้อความต้องอ่านเข้าใจโดยผู้เรียน */
export class CheckError extends Error {}

/** stub ของแบบฝึกหัดเรียกอันนี้ ตราบที่ผู้เรียนยังไม่ได้เขียนโค้ดแทน */
export function todo(): never {
  throw new TodoError("ยังไม่ได้ทำ");
}

export function fail(message: string): never {
  throw new CheckError(message);
}

type Exercise = { n: number; title: string; run: () => unknown };
const exercises: Exercise[] = [];

/** ลงทะเบียนแบบฝึกหัดข้อ n ตัวตรวจทำงานตอนที่ run-lesson เรียก runExercises() */
export function exercise(n: number, title: string, run: () => unknown): void {
  exercises.push({ n, title, run });
}

function describeError(error: unknown): string {
  if (error instanceof CheckError) return error.message;
  const e = error as { isAxiosError?: boolean; response?: { status?: number; data?: unknown }; message?: string };
  if (e?.isAxiosError) {
    const status = e.response?.status;
    if (status === 429) return "API ตอบ 429 (เกิน limit) ไม่ใช่ความผิดของคุณ รอ 1 นาทีแล้วรันใหม่";
    if (status === 401) return "API ตอบ 401 (key ไม่ถูกต้องหรือไม่ได้ใส่) ตรวจไฟล์ .env";
    if (status) return `API ตอบ HTTP ${status}`;
    return `เรียก API ไม่ถึง: ${e.message ?? "ไม่ทราบสาเหตุ"}`;
  }
  const first = String((error as Error)?.message ?? error).split("\n")[0];
  return `โค้ดของคุณทำงานผิดพลาด: ${first}`;
}

/** รันทุกข้อตามลำดับ พิมพ์ผล แล้วคืน exit code (1 ถ้ามีข้อที่ ❌) */
export async function runExercises(): Promise<number> {
  let passed = 0;
  let pending = 0;
  let failed = 0;
  console.log("\n— ตรวจแบบฝึกหัด —");
  for (const ex of exercises) {
    try {
      await ex.run();
      passed++;
      console.log(`✅ ข้อ ${ex.n}: ${ex.title}`);
    } catch (error) {
      if (error instanceof TodoError) {
        pending++;
        console.log(`📝 ข้อ ${ex.n}: ${ex.title} — ยังไม่ได้ทำ`);
      } else {
        failed++;
        console.log(`❌ ข้อ ${ex.n}: ${ex.title}\n   ↳ ${describeError(error)}`);
      }
    }
  }
  console.log(`\nสรุป: ผ่าน ${passed} · ยังไม่ได้ทำ ${pending} · ยังไม่ถูก ${failed} (จาก ${exercises.length} ข้อ)`);
  return failed > 0 ? 1 : 0;
}

/**
 * ไฟล์ lesson.ts โหลดไม่ได้ (เช่น วงเล็บไม่ครบ) พิมพ์ครั้งเดียว ไม่โทษข้อใดข้อหนึ่ง แล้วออกด้วย exit 1
 * บอกเลขบรรทัดและข้อที่บรรทัดนั้นอยู่ใต้ (ถ้ารู้)
 */
export function loadError(error: unknown, file: string): never {
  const text = String((error as Error)?.message ?? error);
  const where = text.match(/:(\d+):(\d+)/);
  let line = "";
  if (where) {
    const lineNo = Number(where[1]);
    let near = "";
    try {
      const lines = readFileSync(file, "utf8").split("\n").slice(0, lineNo);
      for (let i = lines.length - 1; i >= 0; i--) {
        const m = lines[i].match(/ข้อ (\d+):/);
        if (m) {
          near = ` (อยู่ใต้ข้อ ${m[1]})`;
          break;
        }
      }
    } catch {
      /* อ่านไฟล์ไม่ได้ ก็ไม่ระบุข้อ */
    }
    line = ` บรรทัด ${lineNo}${near}`;
  }
  const reason = text.split("\n").find((l) => /ERROR|Error/.test(l))?.replace(/^.*ERROR:\s*/, "") ?? text.split("\n")[0];
  console.log(`❌ เปิดไฟล์ lesson.ts ไม่ได้${line}: ${reason}\n   แก้ตรงนี้ก่อน ข้อที่เหลือยังไม่ได้ตรวจ`);
  process.exit(1);
}

// ---------- ตัวช่วยตรวจ ----------

export function expectString(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string") fail(`${label} ต้องเป็นข้อความ (string) แต่ได้ ${typeof value}`);
  if (value.trim() === "") fail(`${label} เป็นข้อความว่าง`);
}

export function expectEqual<T>(actual: T, expected: T, label: string): void {
  if (actual !== expected) fail(`${label}: ได้ ${JSON.stringify(actual)} ควรได้ ${JSON.stringify(expected)}`);
}

/** อ่าน lesson.ts ของผู้เรียน (ใช้ตรวจ "รูปแบบ" ที่บทนั้นสอน) */
export function readSource(file: string): string {
  return readFileSync(file, "utf8");
}

/** ส่วนของ source ที่อยู่ใต้ "ข้อ n:" จนถึงข้อถัดไปหรือท้ายไฟล์ ไม่รวมตัวอย่างที่ให้มา */
export function exerciseSource(source: string, n: number): string {
  const start = source.search(new RegExp(`ข้อ ${n}:`));
  if (start < 0) return "";
  const rest = source.slice(start + 1);
  const next = rest.search(/ข้อ \d+:/);
  return next < 0 ? rest : rest.slice(0, next);
}

/** ตัดคอมเมนต์ออก เพื่อไม่ให้คำใน // นับเป็นโค้ดของผู้เรียน */
export function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}
