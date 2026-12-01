// ตัวตรวจของบท 02: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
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

type Raw = {
  model: string;
  choices: { message: { role: string; content: string }; finish_reason: string }[];
};

/** JSON ปลอมหน้าตาเหมือนที่ Groq ตอบกลับมา ใช้ตรวจได้โดยไม่เรียก API */
function rawReply(texts: string[]): Raw {
  return {
    model: "qwen/qwen3.8-27b",
    choices: texts.map((content) => ({
      message: { role: "assistant", content },
      finish_reason: "stop",
    })),
  };
}

/** เรียก getReply กับ JSON ปลอม แล้วแปลง error ที่พบบ่อยให้เป็นข้อความไทยบรรทัดเดียว */
function replyText(raw: Raw): unknown {
  try {
    return lesson.getReply(raw);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    if (error instanceof TypeError) {
      fail("getReply อ่าน JSON ไม่ได้: มี property ที่ไม่มีอยู่จริง ไล่เส้นทางจาก choices (array) ลงไปใหม่");
    }
    throw error;
  }
}

function expectReply(raw: Raw, expected: string, label: string): void {
  const reply = replyText(raw);
  if (reply === undefined) fail("getReply คืน undefined: ข้อความอยู่ที่ไหนใน JSON?");
  if (typeof reply === "object" && reply !== null) {
    fail("คืนค่ามาเป็น object ยังไม่ใช่ข้อความ: ลงไปให้ลึกอีกชั้น");
  }
  expectEqual(reply, expected, label);
}

exercise(1, "อ่านข้อความจาก JSON ที่โมเดลตอบกลับมา", async () => {
  // เริ่มด้วย JSON ปลอม (ถ้ายังเป็น stub จะได้ 📝): choices มีสองคำตอบ ต้องได้อันแรก
  expectReply(rawReply(["สวัสดีครับ", "คำตอบที่สอง"]), "สวัสดีครับ", "ข้อความจาก choices แรก");

  // JSON ที่มีคำตอบเดียวก็ต้องอ่านได้
  expectReply(rawReply(["คำตอบเดียว"]), "คำตอบเดียว", "ข้อความจาก choices แรก");

  // ข้อความมีช่องว่างข้างใน ต้องคืนมาตรงตัวทุกตัวอักษร
  expectReply(rawReply(["ตอบ แบบ มี ช่อง ว่าง"]), "ตอบ แบบ มี ช่อง ว่าง", "ข้อความที่มีช่องว่าง");

  // อ่านโค้ดของผู้เรียน: คำตอบต้องมาจาก data ไม่ใช่ข้อความที่พิมพ์ใส่ไว้
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  const returnsLiteral = /(["'`])\s*\S[^"'`]*\1/.test(source);
  const readsData = /\bdata\s*(?:\.|\[)/.test(source);
  if (returnsLiteral && !readsData) {
    fail("ต้องอ่านข้อความจาก data ที่รับเข้ามา ไม่ใช่เขียนข้อความตายตัว");
  }

  // สุดท้ายยิงจริงหนึ่งครั้ง: JSON ของ Groq ต้องอ่านได้เหมือน JSON ปลอม
  const raw = await lesson.askGroqRaw("ตอบคำเดียวว่า ok");
  expectString(replyText(raw), "คำตอบที่อ่านได้จาก JSON จริง");
});
