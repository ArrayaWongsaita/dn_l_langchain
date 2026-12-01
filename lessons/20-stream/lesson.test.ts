// ตัวตรวจของบท 20: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { AIMessageChunk } from "@langchain/core/messages";
import {
  exercise,
  expectEqual,
  expectString,
  fail,
  readSource,
  exerciseSource,
  stripComments,
  TodoError,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

/** stream ปลอม: ปล่อยข้อความทีละส่วนเหมือน chunk ของโมเดล (ไม่เรียก API) */
async function* fakeStream(pieces: string[], delayMs = 0): AsyncGenerator<AIMessageChunk> {
  for (const piece of pieces) {
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    yield new AIMessageChunk(piece);
  }
}

/** ตรวจรูปร่างของผลก่อน แล้วคืนค่าที่อ่านต่อได้ */
function expectResult(value: unknown): { text: string; chunks: number } {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    const got = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    fail(`collect ต้องคืน object ที่มี text กับ chunks แต่ได้ ${got}`);
  }
  const result = value as { text?: unknown; chunks?: unknown };
  if (typeof result.text !== "string") {
    const got = Array.isArray(result.text) ? "array" : typeof result.text;
    fail(`text ต้องเป็นข้อความ (string) แต่ได้ ${got}`);
  }
  if (typeof result.chunks !== "number") {
    fail(`chunks ต้องเป็นจำนวน (number) แต่ได้ ${typeof result.chunks}`);
  }
  return { text: result.text, chunks: result.chunks };
}

exercise(1, "รวมข้อความจาก stream ทีละ chunk", async () => {
  // เรียกฟังก์ชันของผู้เรียนก่อนด้วย stream ปลอม: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่แตะ API
  // ถ้าโค้ดพังระหว่างเรียก ให้จำ error ไว้ก่อนแล้วตรวจรูปแบบให้จบ จะได้บอกจุดที่ผิดชัดๆ
  let first: unknown = undefined;
  let callError: unknown;
  try {
    first = await lesson.collect(fakeStream(["ส", "วัส", "ดี"]));
  } catch (error) {
    if (error instanceof TodoError) throw error;
    callError = error;
  }

  // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
  // exerciseSource เริ่มกลางบรรทัดคอมเมนต์ของโจทย์ จึงตัดบรรทัดแรกออกก่อน แล้วจึงตัดคอมเมนต์ที่เหลือ
  const block = exerciseSource(readSource(LESSON_FILE), 1);
  const firstLineEnd = block.indexOf("\n");
  const source = stripComments(firstLineEnd < 0 ? block : block.slice(firstLineEnd + 1));
  if (!/\bfor\s+await\s*\(/.test(source)) {
    fail("ต้องอ่าน stream ด้วย for await (const chunk of stream) ไม่ใช่ for ธรรมดา");
  }

  if (callError) throw callError;

  // ---------- ตรวจค่าจาก stream ปลอม (ไม่เรียก API) ----------
  const firstResult = expectResult(first);
  expectEqual(firstResult.text, "สวัสดี", "ข้อความที่ต่อจากทุก chunk");
  expectEqual(firstResult.chunks, 3, "จำนวน chunk ที่ได้รับ");

  // stream ที่ไม่มี chunk เลย
  const empty = expectResult(await lesson.collect(fakeStream([])));
  expectEqual(empty.text, "", "ข้อความจาก stream ว่าง");
  expectEqual(empty.chunks, 0, "จำนวน chunk จาก stream ว่าง");

  // chunk ที่ content ว่างยังต้องถูกนับเป็น chunk
  const withEmpty = expectResult(await lesson.collect(fakeStream(["ก", "", "ข"])));
  expectEqual(withEmpty.text, "กข", "ข้อความเมื่อมี chunk ที่ content ว่าง");
  expectEqual(withEmpty.chunks, 3, "ต้องนับ chunk ที่ content ว่างด้วย");

  // chunk ที่มาช้ากว่าจะถูกอ่านจนครบ (พิสูจน์ว่าอ่านแบบ async จริง)
  const delayed = expectResult(await lesson.collect(fakeStream(["ที", "ละ", "คำ"], 5)));
  expectEqual(delayed.text, "ทีละคำ", "ข้อความจาก stream ที่ chunk มาช้า");
  expectEqual(delayed.chunks, 3, "จำนวน chunk จาก stream ที่ chunk มาช้า");

  // ---------- ยิงจริงหนึ่งครั้ง: stream จากโมเดลต้องอ่านได้ ----------
  const answer = expectResult(await lesson.collect(await lesson.model.stream("ตอบคำเดียวว่า ok")));
  expectString(answer.text, "ข้อความที่ได้จาก stream จริง");
  if (answer.chunks < 1) fail("ต้องได้อย่างน้อย 1 chunk จาก stream จริง แต่ได้ 0");
});
