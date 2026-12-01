// ตัวตรวจของบท 18: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { exercise, fail, readSource, stripComments, todo } from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

type ReviewSchemaLike = {
  def?: { type?: string };
  shape?: Record<string, { description?: string }>;
  safeParse: (data: unknown) => { success: boolean };
};

/** ค่าที่ผู้เรียน export ต้องเป็น schema ของ zod จริง ไม่ใช่ฟังก์ชันที่ยังไม่ได้เรียก */
function reviewSchema(): ReviewSchemaLike {
  const schema: unknown = lesson.ReviewSchema;
  if (typeof schema !== "object" || schema === null || typeof (schema as ReviewSchemaLike).safeParse !== "function") {
    fail("ReviewSchema ต้องเป็น schema ของ zod (ผลจาก z.object) ไม่ใช่ฟังก์ชันหรือค่าอื่น");
  }
  return schema as ReviewSchemaLike;
}

function expectParse(schema: ReviewSchemaLike, data: unknown, expected: boolean, message: string): void {
  if (schema.safeParse(data).success !== expected) fail(message);
}

exercise(1, "สร้าง schema ตรวจรูปร่างของรีวิวสินค้า", async () => {
  // เอา schema ของผู้เรียนมาตรวจก่อน: ถ้ายังเป็นก้อนว่างจาก stub จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const schema = reviewSchema();
  const shape = schema.shape ?? {};
  if (schema.def?.type === "object" && Object.keys(shape).length === 0) todo();

  // ตรวจรูปแบบของโค้ด: บทนี้ใช้ zod 4 ผ่าน import จาก "zod" ไม่ใช่ "zod/v3"
  const source = stripComments(readSource(LESSON_FILE));
  if (/["']zod\/v3["']/.test(source)) {
    fail('ต้อง import z จากแพ็กเกจ "zod" (zod 4) ไม่ใช่ "zod/v3"');
  }
  if (!/from\s*["']zod["']/.test(source)) {
    fail('ต้อง import { z } จากแพ็กเกจ "zod"');
  }
  if (schema.def?.type !== "object" || !schema.shape) {
    fail("ReviewSchema ต้องเป็น z.object ที่มี field sentiment, score, summary");
  }

  for (const field of ["sentiment", "score", "summary"]) {
    if (!(field in shape)) fail(`schema ยังขาด field ${field}`);
  }
  for (const field of ["sentiment", "score", "summary"]) {
    const description = shape[field]?.description;
    if (typeof description !== "string" || description.trim() === "") {
      fail(`field ${field} ยังไม่มีคำอธิบาย: เติม .describe("...") ให้ทุก field`);
    }
  }

  // ตรวจจากข้อมูลที่เขียนมือ ไม่เรียกโมเดล: ค่าที่ถูกต้องผ่าน ค่าที่ผิดรูปต้องไม่ผ่าน
  const good = { sentiment: "positive", score: 5, summary: "ดี" };
  expectParse(schema, good, true, 'รีวิวที่ถูกต้อง (sentiment "positive", score 5, summary "ดี") ต้องผ่าน schema');
  expectParse(schema, { ...good, score: 1 }, true, "score 1 ต้องผ่าน: คะแนน 1 ถึง 5 ใช้ได้ทั้งช่วง");
  expectParse(schema, { ...good, sentiment: "great" }, false, 'sentiment "great" ต้องไม่ผ่าน: รับเฉพาะ "positive" | "negative" | "neutral"');
  expectParse(schema, { ...good, score: 0 }, false, "score 0 ต้องไม่ผ่าน: คะแนนต้องอยู่ระหว่าง 1 ถึง 5");
  expectParse(schema, { ...good, score: 6 }, false, "score 6 ต้องไม่ผ่าน: คะแนนต้องอยู่ระหว่าง 1 ถึง 5");
  expectParse(schema, { ...good, score: 3.5 }, false, "score 3.5 ต้องไม่ผ่าน: คะแนนต้องเป็นจำนวนเต็ม");
  expectParse(schema, { sentiment: "positive", score: 5 }, false, "ข้อมูลที่ไม่มี summary ต้องไม่ผ่าน: summary เป็น field ที่ต้องมี");
});
