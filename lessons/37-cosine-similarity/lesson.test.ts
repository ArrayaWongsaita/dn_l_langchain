// ตัวตรวจของบท 37: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { exercise, fail } from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

/** ค่าที่ได้ต้องเป็นตัวเลขและใกล้ค่าที่คาด (ทศนิยมคลาดได้เล็กน้อยจาก sqrt) */
function approx(actual: unknown, expected: number, what: string): void {
  if (typeof actual !== "number" || !Number.isFinite(actual)) {
    const got = typeof actual === "string" ? `"${actual}"` : String(actual);
    fail(`${what}: ต้องได้ ${expected} แต่ได้ ${got} ซึ่งไม่ใช่จำนวนจริงที่ใช้ได้`);
  }
  if (Math.abs(actual - expected) > 1e-9) {
    fail(`${what}: ต้องได้ ${expected} แต่ได้ ${actual}`);
  }
}

/** เทียบเวกเตอร์ทีละตัว: ใช้ตรวจว่าโค้ดไม่เขียนทับ input */
function sameVector(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((n, index) => n === b[index]);
}

/** เรียกด้วยความยาวไม่เท่ากันแล้วต้องได้ Error พร้อมข้อความที่กำหนด */
function expectUnequalLengths(): void {
  let caught: unknown;
  try {
    lesson.cosineSimilarity([1, 2], [1, 2, 3]);
  } catch (error) {
    caught = error;
  }
  if (!(caught instanceof Error)) {
    fail("เวกเตอร์ยาวไม่เท่ากันต้องโยน Error แต่โค้ดไม่ได้โยน Error ออกมา");
  }
  if (caught.message !== "ความยาวเวกเตอร์ไม่เท่ากัน") {
    fail(`ข้อความ error ต้องเป็น "ความยาวเวกเตอร์ไม่เท่ากัน" แต่ได้ "${caught.message}"`);
  }
}

exercise(1, "วัดความใกล้ของเวกเตอร์สองตัว", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  lesson.cosineSimilarity([1, 0], [1, 0]);

  // ---------- ตรวจจากข้อมูลที่เขียนมือ ไม่เรียก API ----------
  approx(lesson.cosineSimilarity([1, 0], [1, 0]), 1, "เวกเตอร์เดียวกัน");
  approx(lesson.cosineSimilarity([1, 0], [0, 1]), 0, "เวกเตอร์ตั้งฉาก");
  approx(lesson.cosineSimilarity([1, 0], [-1, 0]), -1, "เวกเตอร์ตรงข้าม");
  approx(lesson.cosineSimilarity([1, 2, 3], [2, 4, 6]), 1, "เวกเตอร์ทิศเดียวกันแต่ยาวต่างกัน");
  approx(lesson.cosineSimilarity([3, 4], [4, 3]), 0.96, "คู่ [3,4] กับ [4,3]");
  approx(lesson.cosineSimilarity([0, 0], [1, 1]), 0, "เวกเตอร์ศูนย์");

  // เวกเตอร์ที่ส่งเข้ามาต้องไม่ถูกแก้: เอาสำเนาเทียบหลังเรียก
  const left = [1, 2, 3];
  const right = [2, 4, 6];
  const leftCopy = [...left];
  const rightCopy = [...right];
  lesson.cosineSimilarity(left, right);
  if (!sameVector(left, leftCopy) || !sameVector(right, rightCopy)) {
    fail("ห้ามแก้เวกเตอร์ที่รับเข้ามา: ให้คำนวณจากค่าที่มีโดยไม่เขียนทับ a หรือ b");
  }

  expectUnequalLengths();

  // ---------- ยิงจริงหนึ่งครั้ง: แมวต้องใกล้ลูกแมวมากกว่าใกล้รถยนต์ ----------
  const vectors = await lesson.makeEmbeddings().embedDocuments(["แมว", "ลูกแมว", "รถยนต์"]);
  if (vectors.length !== 3) {
    fail(`ต้องได้เวกเตอร์ 3 ตัวจาก 3 ข้อความ แต่ได้ ${vectors.length}`);
  }
  const close = lesson.cosineSimilarity(vectors[0], vectors[1]);
  const far = lesson.cosineSimilarity(vectors[0], vectors[2]);
  if (!(close > far)) {
    fail(`"แมว" ต้องใกล้ "ลูกแมว" มากกว่า "รถยนต์" แต่ได้ ${close} กับ ${far}: ตรวจการหารด้วยความยาวของทั้งสองเวกเตอร์`);
  }
});
