// ตัวตรวจของบท 23: ผู้เรียนไม่ต้องแก้ไฟล์นี้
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
const GROQ_ID = "groq:qwen/qwen3.8-27b";

exercise(1, "สร้างโมเดลจากชื่อแล้วถามเป็นข้อความ", async () => {
  // เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  // ถ้าเรียกไม่สำเร็จ ให้จำ error ไว้ก่อนแล้วตรวจรูปแบบให้จบ จะได้บอกจุดที่ผิดชัดๆ
  let answer: unknown;
  let callError: unknown;
  try {
    answer = await lesson.askBy(GROQ_ID, "ตอบคำเดียวว่า ok");
  } catch (error) {
    if (error instanceof TodoError) throw error;
    callError = error;
  }

  // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
  // exerciseSource เริ่มกลางบรรทัดคอมเมนต์ของโจทย์ จึงตัดบรรทัดแรกออกก่อน แล้วจึงตัดคอมเมนต์ที่เหลือ
  const block = exerciseSource(readSource(LESSON_FILE), 1);
  const firstLineEnd = block.indexOf("\n");
  const source = stripComments(firstLineEnd < 0 ? block : block.slice(firstLineEnd + 1));
  const whole = stripComments(readSource(LESSON_FILE));

  if (!/\binitChatModel\s*\(/.test(source)) {
    fail("ต้องสร้างโมเดลด้วย initChatModel จาก langchain/chat_models/universal");
  }
  if (/from\s+["']@langchain\/(groq|openai)["']/.test(whole) || /\bnew\s+Chat(Groq|OpenAI)\s*\(/.test(source)) {
    fail("ห้าม import ChatGroq/ChatOpenAI: บทนี้สร้างโมเดลจากชื่อด้วย initChatModel");
  }
  if (source.includes("groq:qwen/qwen3.8-27b") || /initChatModel\s*\(\s*["'`]/.test(source)) {
    fail("ห้ามเขียน id ตายตัวในฟังก์ชัน: ต้องใช้ id ที่รับเข้ามา");
  }
  if (!/\bmaxTokens\s*:/.test(source)) {
    fail("ต้องส่ง maxTokens ในตัวเลือกของ initChatModel เพื่อจำกัดความยาวคำตอบ");
  }
  if (!/\.invoke\s*\([^)]*question/.test(source)) {
    fail("ต้องส่ง question ที่รับเข้ามาเข้า model.invoke(...) ไม่ใช่คำถามตายตัว");
  }

  if (callError) {
    const reason = String((callError as Error)?.message ?? callError).split("\n")[0];
    if (/infer model provider|Unsupported/i.test(reason)) {
      fail(`สร้างโมเดลจาก id "${GROQ_ID}" ไม่ได้: ชื่อต้องเป็นรูปแบบ "ค่าย:ชื่อโมเดล"`);
    }
    if (/invoke is not a function/i.test(reason)) {
      fail("model ยังเป็น Promise: ต้อง await makeModel(id) ก่อนเรียก .invoke");
    }
    fail(`askBy เรียกไม่สำเร็จ: ${reason}`);
  }

  // ---------- ตรวจค่าที่ได้ ----------
  if (typeof answer !== "string") {
    fail(`askBy ต้องคืนข้อความ (string) แต่ได้ ${typeof answer}: อ่าน .content จากผลของ invoke แล้วคืนเฉพาะข้อความ`);
  }
  if (answer.includes("[object Promise]")) {
    fail('askBy คืน "[object Promise]" แทนคำตอบ: ต้อง await ผลของ invoke ก่อน');
  }
  expectString(answer, "คำตอบจาก askBy");

  // ---------- ตรวจเพิ่มแบบไม่เรียก API: id ที่ไม่รู้จักต้องถูกปฏิเสธ ----------
  let rejected = false;
  try {
    await lesson.askBy("nonsense:abc", "hi");
  } catch (error) {
    if (error instanceof TodoError) throw error;
    rejected = true;
  }
  if (!rejected) {
    fail("askBy ต้องสร้างโมเดลจาก id ที่รับเข้ามาจริง: id ที่ไม่รู้จักต้อง throw ไม่ใช่ตอบกลับมา");
  }
});
