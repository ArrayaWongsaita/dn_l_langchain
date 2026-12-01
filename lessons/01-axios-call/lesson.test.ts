// ตัวตรวจของบท 01: ผู้เรียนไม่ต้องแก้ไฟล์นี้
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

exercise(1, "เรียก Groq ด้วย axios แล้วคืน JSON ดิบ", async () => {
  let data: unknown = undefined;
  let apiError: unknown = undefined;
  try {
    data = await lesson.askGroq("ตอบคำเดียวว่า ok");
  } catch (error) {
    if (error instanceof TodoError) throw error;
    apiError = error;
  }

  // อ่านโค้ดหลังยืนยันแล้วว่าไม่ได้เป็น stub
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));

  if (!/\baxios\.post\b/.test(source)) {
    fail("ต้องเรียกด้วย axios.post ไม่ใช่ fetch หรือวิธีอื่น");
  }
  if (!/(?<![\w-])authorization\b/i.test(source)) {
    fail("header ของ request ต้องชื่อ Authorization (ไม่ใช่ Authorisation หรือชื่ออื่น)");
  }
  if (!/\bBearer\s/i.test(source)) {
    fail('ต้องมีคำว่า Bearer นำหน้า key ใน header Authorization เช่น "Bearer <key>"');
  }
  if (/gsk_/.test(source)) {
    fail("อย่าเขียน key ลงในโค้ดโดยตรง ให้อ่านจาก process.env.GROQ_API_KEY");
  }
  if (!/\bprocess\.env(?:\.GROQ_API_KEY\b|\[["']GROQ_API_KEY["']\])/.test(source)) {
    fail("ต้องอ่าน key จาก process.env.GROQ_API_KEY (ชื่อนี้เท่านั้น)");
  }
  if (!/\bmessages\b/.test(source)) {
    fail("body ที่ส่งไปต้องมี messages ซึ่งเก็บข้อความที่จะถามโมเดล");
  }
  if ((source.match(/\bquestion\b/g) ?? []).length < 2) {
    fail("ต้องส่ง question ที่รับเข้ามาเป็นคำถาม (ใน content) ไม่ใช่คำถามตายตัว");
  }

  if (apiError !== undefined) throw apiError;

  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    fail("คืนค่าผิดชนิด: ต้องคืน response.data (ก้อน JSON) ไม่ใช่ค่าอื่น");
  }
  const body = data as { choices?: unknown; model?: unknown };
  if (!Array.isArray(body.choices) || body.choices.length < 1) {
    fail("คืนค่าผิดชนิด: ต้องคืน response.data (ก้อน JSON) ไม่ใช่ response ทั้งก้อน");
  }
  expectString(body.model, "model ใน JSON ที่ได้");
});
