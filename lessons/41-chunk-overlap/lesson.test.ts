// ตัวตรวจของบท 41: ผู้เรียนไม่ต้องแก้ไฟล์นี้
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

/** เรียกฟังก์ชันของผู้เรียน: stub (todo) ต้องไหลผ่านเป็น 📝 แต่ error อื่นอธิบายเป็นภาษาไทย */
async function chunksOf(text: string, size: number, overlap: number, what: string): Promise<string[]> {
  try {
    return await lesson.chunkWithOverlap(text, size, overlap);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    const first = String((error as Error)?.message ?? error).split("\n")[0];
    fail(`${what}: เรียกแล้วได้ error "${first}" ต้องคืน array ของข้อความ — ตรวจว่า size เข้า chunkSize และ overlap เข้า chunkOverlap`);
  }
}

/** ความยาวของท่อนท้าย a ที่ไปโผล่ที่ต้น b (0 ถ้าไม่มีเลย) */
function sharedTail(a: string, b: string, most: number): number {
  const head = b.slice(0, most * 2);
  for (let len = Math.min(most, a.length); len > 0; len--) {
    if (head.includes(a.slice(-len))) return len;
  }
  return 0;
}

/** เรียกด้วย overlap ไม่น้อยกว่า size แล้วต้องได้ Error พร้อมข้อความที่กำหนด */
async function expectRejected(overlap: number, what: string): Promise<void> {
  let caught: unknown;
  try {
    await lesson.chunkWithOverlap(lesson.LONG_TEXT, 200, overlap);
  } catch (error) {
    caught = error;
  }
  if (caught instanceof TodoError) throw caught;
  if (!(caught instanceof Error)) {
    fail(`${what}: overlap ไม่น้อยกว่า size ต้องโยน Error ออกมา แต่โค้ดคืนค่าปกติ`);
  }
  if (caught.message !== "overlap ต้องน้อยกว่า size") {
    fail(`${what}: ข้อความ error ต้องเป็น "overlap ต้องน้อยกว่า size" แต่ได้ "${caught.message}"`);
  }
}

exercise(1, "ตัดข้อความให้ชิ้นที่ติดกันมีข้อความซ้ำกัน", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const withOverlap = asChunks(
    await chunksOf(lesson.LONG_TEXT, 200, 40, "ผลของ LONG_TEXT ขนาด 200 overlap 40"),
    "ผลของ LONG_TEXT ขนาด 200 overlap 40",
  );

  // ---------- ตรวจจากข้อมูลในไฟล์ ไม่เรียก API ----------
  if (withOverlap.length <= 1) {
    fail(`LONG_TEXT ต้องถูกตัดมากกว่า 1 ชิ้น แต่ได้ ${withOverlap.length} ชิ้น: ตรวจว่าได้ส่ง size เข้า chunkSize แล้ว`);
  }
  for (const chunk of withOverlap) {
    if (chunk.length > 200) {
      fail(`มีชิ้นยาว ${chunk.length} ตัวอักษร เกินขนาด 200: ต้องส่ง size เข้า chunkSize โดยพิมพ์ชื่อตัวเลือกให้ตรง (S ตัวใหญ่)`);
    }
  }

  let longest = 0;
  for (let index = 0; index + 1 < withOverlap.length; index++) {
    longest = Math.max(longest, sharedTail(withOverlap[index], withOverlap[index + 1], 40));
  }
  if (longest < 10) {
    fail(`ชิ้นที่ติดกันไม่มีข้อความซ้ำกัน (ท่อนท้ายชิ้นแรกที่ไปโผล่ต้นชิ้นถัดไปยาวสุด ${longest} ตัวอักษร): ต้องส่ง size เข้า chunkSize และ overlap เข้า chunkOverlap`);
  }

  const noOverlap = asChunks(
    await chunksOf(lesson.LONG_TEXT, 200, 0, "ผลของ LONG_TEXT ขนาด 200 overlap 0"),
    "ผลของ LONG_TEXT ขนาด 200 overlap 0",
  );
  if (noOverlap.length > 1 && noOverlap[1].includes(noOverlap[0].slice(-15))) {
    fail("overlap 0 ต้องไม่มีข้อความซ้ำระหว่างชิ้น: ท้ายชิ้นที่ 1 ไม่ควรไปอยู่ต้นชิ้นที่ 2");
  }
  if (withOverlap.length < noOverlap.length) {
    fail(`overlap 40 ต้องได้ชิ้นไม่น้อยกว่า overlap 0 แต่ได้ ${withOverlap.length} กับ ${noOverlap.length} ชิ้น`);
  }

  await expectRejected(200, "overlap 200 กับ size 200");
  await expectRejected(250, "overlap 250 กับ size 200");

  // ---------- ตรวจรูปแบบจาก source: บทนี้ฝึกชื่อตัวเลือก chunkOverlap ----------
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!source.includes("chunkOverlap")) {
    fail('ต้องกำหนดจำนวนตัวอักษรที่ซ้อนกันด้วยตัวเลือกชื่อ "chunkOverlap" (O ตัวใหญ่)');
  }
});
