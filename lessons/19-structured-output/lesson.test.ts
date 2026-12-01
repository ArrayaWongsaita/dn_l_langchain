// ตัวตรวจของบท 19: ผู้เรียนไม่ต้องแก้ไฟล์นี้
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
const REVIEW = "สินค้าดีมาก ส่งไวสุดๆ แนะนำเลย";

exercise(1, "ดึงผลวิเคราะห์รีวิวออกมาเป็น object", async () => {
  // เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  // ถ้าโค้ดพังระหว่างเรียก ให้จำ error ไว้ก่อนแล้วตรวจรูปแบบให้จบ จะได้บอกจุดที่ผิดชัดๆ
  let result: unknown = undefined;
  let callError: unknown;
  try {
    result = await lesson.analyzeReview(REVIEW);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    callError = error;
  }

  // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
  // exerciseSource เริ่มกลางบรรทัดคอมเมนต์ของโจทย์ จึงตัดบรรทัดแรกออกก่อน แล้วจึงตัดคอมเมนต์ที่เหลือ
  const block = exerciseSource(readSource(LESSON_FILE), 1);
  const firstLineEnd = block.indexOf("\n");
  const source = stripComments(firstLineEnd < 0 ? block : block.slice(firstLineEnd + 1));

  if (!/\bmodel\s*\.\s*withStructuredOutput\s*\(/.test(source)) {
    fail("ต้องเรียก model.withStructuredOutput(...) กับโมเดลที่ให้มา ไม่ใช่ model.invoke เปล่าๆ หรือเรียกกับตัวอื่น");
  }
  if (!/withStructuredOutput\s*\(\s*ReviewSchema\b/.test(source)) {
    fail("ต้องส่ง ReviewSchema ตัวที่ให้มาเข้าไปใน withStructuredOutput(...) ไม่ใช่เรียกเปล่าๆ หรือใช้ schema ตัวอื่น");
  }
  if (/\breturn\s*\{[\s\S]{0,400}?\bsentiment\s*:/.test(source)) {
    fail("ไม่ต้องเขียน object คำตอบเอง: คืนผลที่ได้จาก withStructuredOutput ตาม ReviewSchema");
  }
  if (!/\bawait\b[^;]*?\.invoke\s*\(/s.test(source)) {
    fail("ต้อง await ผลของ invoke ก่อนคืนค่า: ถ้าไม่ await ตัวแปรที่ได้จะเป็น Promise ไม่ใช่ object");
  }
  if ((source.match(/\btext\b/g) ?? []).length < 2) {
    fail("ต้องใส่ข้อความรีวิวที่รับเข้ามา (text) ลงในคำสั่งด้วย ไม่ใช่ใช้คำสั่งตายตัว");
  }

  if (callError) throw callError;

  // ---------- ตรวจผลที่ได้ ----------
  if (result === null || typeof result !== "object" || Array.isArray(result)) {
    const got = result === null ? "null" : Array.isArray(result) ? "array" : typeof result;
    fail(`analyzeReview ต้องคืน object ที่มี sentiment, score, summary แต่ได้ ${got}`);
  }

  const parsed = lesson.ReviewSchema.safeParse(result);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue.path.length > 0 ? `field ${issue.path.join(".")}` : "ทั้งก้อน";
    fail(`ผลที่ได้ไม่ตรงกับ ReviewSchema (${where}): ต้องมี field ครบและชนิดตรงตาม schema`);
  }
});
