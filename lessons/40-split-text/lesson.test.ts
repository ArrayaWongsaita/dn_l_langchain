// ตัวตรวจของบท 40: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import {
  exercise,
  expectEqual,
  fail,
  readSource,
  exerciseSource,
  stripComments,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

/** เอา whitespace ออกทั้งหมด เพื่อดูว่าเนื้อหาเดิมยังอยู่ครบหรือไม่ */
function withoutSpaces(text: string): string {
  return text.replace(/\s/g, "");
}

/** ตรวจว่าเป็น array ของข้อความที่ไม่ว่าง */
function asChunks(value: unknown, what: string): string[] {
  if (!Array.isArray(value)) {
    fail(`${what} ต้องคืน array ของข้อความ (string[]) แต่ได้ ${typeof value}`);
  }
  for (let index = 0; index < value.length; index++) {
    const chunk: unknown = value[index];
    if (typeof chunk !== "string") {
      const isDocument = typeof chunk === "object" && chunk !== null && "pageContent" in chunk;
      if (isDocument) {
        fail(`${what} คืน Document: ต้องคืนเฉพาะข้อความของแต่ละชิ้น (string) ไม่ใช่ Document`);
      }
      fail(`${what} รายการที่ ${index + 1} ต้องเป็นข้อความ (string) แต่ได้ ${typeof chunk}`);
    }
    if (chunk.trim() === "") {
      fail(`${what} รายการที่ ${index + 1} เป็นข้อความว่าง`);
    }
  }
  return value as string[];
}

/** ทุกชิ้นต้องยาวไม่เกิน size ตัวอักษร */
function expectChunkSizes(chunks: string[], size: number, what: string): void {
  for (const chunk of chunks) {
    if (chunk.length > size) {
      fail(`${what}: มีชิ้นยาว ${chunk.length} ตัวอักษร เกินขนาด ${size} ที่กำหนด`);
    }
  }
}

exercise(1, "ตัดข้อความยาวเป็นชิ้นตามขนาดที่กำหนด", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const chunks200 = asChunks(await lesson.chunkText(lesson.LONG_TEXT, 200), "ผลของ LONG_TEXT ขนาด 200");

  // ---------- ตรวจจากข้อมูลในไฟล์ ไม่เรียก API ----------
  if (chunks200.length <= 1) {
    fail(`LONG_TEXT ต้องถูกตัดมากกว่า 1 ชิ้น แต่ได้ ${chunks200.length} ชิ้น: ตรวจว่าได้ส่ง size เข้า chunkSize แล้ว`);
  }
  expectChunkSizes(chunks200, 200, "ขนาด 200");
  const original = withoutSpaces(lesson.LONG_TEXT);
  const joined = withoutSpaces(chunks200.join(""));
  if (joined !== original) {
    if (original.startsWith(joined)) {
      fail("ชิ้นที่ได้ขาดข้อความตอนท้าย: ต้องเก็บข้อความเดิมไว้ครบทุกตัวอักษร");
    }
    fail("เนื้อหาชิ้นที่ได้ไม่ตรงกับ LONG_TEXT: ต้องตัดโดยไม่เพิ่มหรือตัดตัวอักษรทิ้ง");
  }

  const short = asChunks(await lesson.chunkText("สั้น", 200), 'ผลของ "สั้น" ขนาด 200');
  expectEqual(short.length, 1, 'จำนวนชิ้นของ "สั้น"');
  if (short[0] !== "สั้น") {
    fail(`ข้อความที่สั้นกว่าขนาดต้องได้ "สั้น" กลับมาตรงตัว แต่ได้ ${JSON.stringify(short[0])}`);
  }

  const small = asChunks(await lesson.chunkText(lesson.LONG_TEXT, 100), "ผลของ LONG_TEXT ขนาด 100");
  const large = asChunks(await lesson.chunkText(lesson.LONG_TEXT, 300), "ผลของ LONG_TEXT ขนาด 300");
  expectChunkSizes(small, 100, "ขนาด 100");
  expectChunkSizes(large, 300, "ขนาด 300");
  if (small.length < chunks200.length) {
    fail(`ขนาด 100 ต้องได้ชิ้นไม่น้อยกว่าขนาด 200 แต่ได้ ${small.length} กับ ${chunks200.length} ชิ้น`);
  }
  if (large.length >= small.length) {
    fail(`ขนาดใหญ่ขึ้นต้องได้ชิ้นน้อยลง แต่ขนาด 300 ได้ ${large.length} ชิ้น ส่วนขนาด 100 ได้ ${small.length} ชิ้น`);
  }

  // ---------- ตรวจรูปแบบจาก source: บทนี้ฝึกใช้คลาสและชื่อตัวเลือก chunkSize ----------
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!source.includes("RecursiveCharacterTextSplitter")) {
    fail("ต้องใช้ RecursiveCharacterTextSplitter ในการตัดข้อความ");
  }
  if (!source.includes("chunkSize")) {
    fail('ต้องกำหนดขนาดชิ้นด้วยตัวเลือกชื่อ "chunkSize" (S ตัวใหญ่)');
  }
});
