// ตัวตรวจของบท 22: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import {
  exercise,
  expectString,
  fail,
  readSource,
  exerciseSource,
  stripComments,
  TodoError,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

/** ตรวจว่าผลลัพธ์เป็น runnable ที่เรียกใช้ได้ แล้วคืนค่าเพื่อดูโครงของตัวห่อ (ไม่เรียก API) */
function expectRunnable(value: unknown): { runnable?: unknown; fallbacks?: unknown } {
  if (typeof value === "function") {
    fail("ต้องเรียก withFallbacks(...) แล้วคืนผลที่ได้ ไม่ใช่คืนตัวเมธอด");
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    const got = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    fail(`makeResilient ต้องคืน runnable แต่ได้ ${got}`);
  }
  const runnable = value as { invoke?: unknown; runnable?: unknown; fallbacks?: unknown };
  if (typeof runnable.invoke !== "function") {
    fail("ผลลัพธ์ต้องมีเมธอด invoke ไว้เรียกโมเดล");
  }
  return runnable;
}

exercise(1, "ห่อโมเดลหลักให้มีตัวสำรอง", async () => {
  // เรียกก่อนด้วยโมเดลจริง (ยังไม่ยิง API): ถ้ายังเป็น stub จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  // ถ้าโค้ดพังตอนเรียก ให้จำ error ไว้ก่อนแล้วตรวจรูปแบบให้จบ จะได้บอกจุดที่ผิดชัดๆ
  let resilient: unknown = undefined;
  let callError: unknown;
  try {
    resilient = lesson.makeResilient(lesson.groq, lesson.tokenme);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    callError = error;
  }

  // ---------- ตรวจค่าที่ได้ โดยไม่เรียก API ----------
  if (!callError) {
    const runnable = expectRunnable(resilient);
    if (resilient === lesson.groq) {
      fail("ต้องคืนผลของ withFallbacks ไม่ใช่ primary เดิม: ให้ primary เป็นตัวหลักของตัวห่อ");
    }
    if (resilient === lesson.tokenme) {
      fail("ต้องคืนตัวห่อที่มี primary เป็นตัวหลัก ไม่ใช่คืน backup ตรงๆ");
    }
    if (runnable.runnable !== undefined && runnable.runnable !== lesson.groq) {
      fail("ตัวห่อต้องเริ่มจาก primary: สลับ primary กับ backup หรือเปล่า");
    }
    const fallbacks = runnable.fallbacks;
    if (!Array.isArray(fallbacks)) {
      fail("ผลลัพธ์ต้องมาจาก withFallbacks และมีรายการ fallbacks เป็น array ที่ใส่ backup ไว้");
    }
    if (fallbacks.length !== 1 || fallbacks[0] !== lesson.tokenme) {
      fail("fallbacks ต้องมี backup เพียงตัวเดียวตามที่รับเข้ามา");
    }
  }

  // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
  // exerciseSource เริ่มกลางบรรทัดคอมเมนต์ของโจทย์ จึงตัดบรรทัดแรกออกก่อน แล้วจึงตัดคอมเมนต์ที่เหลือ
  const block = exerciseSource(readSource(LESSON_FILE), 1);
  const firstLineEnd = block.indexOf("\n");
  const source = stripComments(firstLineEnd < 0 ? block : block.slice(firstLineEnd + 1));
  if (!/\bwithFallbacks\s*\(/.test(source)) {
    fail("ต้องเรียกเมธอด withFallbacks ของ primary แล้วคืนผลที่ได้ ไม่ใช่เขียน try/catch เอง");
  }
  if (!/\bfallbacks\b/.test(source)) {
    fail("ต้องส่ง backup เป็นรายการในตัวเลือก fallbacks ของ withFallbacks");
  }
  if (/\b(tokenme|brokenGroq|groq)\b/.test(source)) {
    fail("ห้ามอ้างชื่อโมเดลตายตัวในฟังก์ชัน: ต้องใช้ backup ที่รับเข้ามา");
  }

  if (callError) throw callError;

  // ---------- ยิงจริงหนึ่งครั้ง: brokenGroq พังก่อน แล้ว TokenMe ต้องตอบแทน ----------
  const wrapper = lesson.makeResilient(lesson.brokenGroq, lesson.tokenme);
  const answer = (await wrapper.invoke("ตอบคำเดียวว่า ok")) as { content?: unknown };
  const content = answer?.content;
  if (typeof content !== "string") {
    fail(`คำตอบที่ได้ต้องมี content เป็นข้อความ แต่ได้ ${typeof content}`);
  }
  expectString(content, "ข้อความที่ได้จากโมเดลสำรอง");
});
