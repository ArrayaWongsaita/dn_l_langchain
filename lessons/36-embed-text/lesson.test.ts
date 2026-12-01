// ตัวตรวจของบท 36: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import {
  exercise,
  fail,
  readSource,
  exerciseSource,
  stripComments,
  TodoError,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));
const DIMENSIONS = 768;

/** ตรวจว่าเป็นเวกเตอร์ของจำนวนจริง 768 ตัว */
function expectVector(value: unknown, label: string): number[] {
  if (!Array.isArray(value)) {
    fail(`${label} ต้องเป็น array ของตัวเลข แต่ได้ ${typeof value}`);
  }
  if (value.length !== DIMENSIONS) {
    fail(`${label} ยาว ${value.length} แต่ต้องได้ ${DIMENSIONS} ตัว: ความยาวต้องมาจาก makeEmbeddings() ที่ตั้ง 768 ไว้ และห้ามตัดทอนเวกเตอร์`);
  }
  for (const n of value) {
    if (typeof n !== "number" || !Number.isFinite(n)) {
      fail(`${label} ต้องมีแต่ตัวเลข (number) แต่เจอ ${typeof n}`);
    }
  }
  return value;
}

function sameVector(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((n, index) => n === b[index]);
}

exercise(1, "แปลงหลายข้อความเป็นเวกเตอร์", async () => {
  // เรียกฟังก์ชันของผู้เรียนก่อน: รายการว่างต้องได้ [] โดยไม่แตะ API (ถ้ายังเป็น stub จะได้ 📝)
  let empty: unknown;
  try {
    empty = await lesson.embedAll([]);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    fail("ส่งรายการว่างเข้ามาแล้วโค้ดพัง: ต้องคืน [] ทันทีโดยไม่เรียก API");
  }
  if (!Array.isArray(empty) || empty.length !== 0) {
    const got = Array.isArray(empty) ? `array ยาว ${empty.length}` : typeof empty;
    fail(`ส่งรายการว่างเข้ามาต้องได้ array ว่าง [] แต่ได้ ${got}`);
  }

  // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (/\bembedQuery\s*\(/.test(source)) {
    fail("ห้ามใช้ embedQuery ทีละประโยค: ส่งทั้ง array ให้ embedDocuments ครั้งเดียวเพื่อประหยัดคำขอ");
  }
  if (!/\bembedDocuments\s*\(/.test(source)) {
    fail("ต้องเรียก embedDocuments (มี s) กับ texts ทั้ง array ในครั้งเดียว");
  }

  // ---------- ยิงจริงหนึ่งครั้ง: 2 ข้อความต้องได้ 2 เวกเตอร์ที่ต่างกัน ----------
  const vectors: unknown = await lesson.embedAll(["แมว", "หมา"]);
  if (!Array.isArray(vectors)) {
    fail(`ต้องคืน array ของเวกเตอร์ แต่ได้ ${typeof vectors}`);
  }
  if (vectors.length !== 2) {
    if (vectors.length > 0 && typeof vectors[0] === "number") {
      fail(`ได้ตัวเลข ${vectors.length} ตัวแบนๆ: ต้องคืน array ของเวกเตอร์ หนึ่งตัวต่อหนึ่งข้อความ`);
    }
    fail(`ส่ง 2 ข้อความต้องได้ 2 เวกเตอร์ แต่ได้ ${vectors.length}: ตรวจว่า await ผลของ embedDocuments แล้วคืนทั้ง array`);
  }

  const first = expectVector(vectors[0], 'เวกเตอร์ของ "แมว"');
  const second = expectVector(vectors[1], 'เวกเตอร์ของ "หมา"');
  if (sameVector(first, second)) {
    fail("สองข้อความต่างกันได้เวกเตอร์ชุดเดียวกัน: ต้องได้เวกเตอร์ของแต่ละข้อความแยกกัน");
  }
});
