// ตัวตรวจของบท 11: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { ChatGroq } from "@langchain/groq";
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
const MODEL = "qwen/qwen3.8-27b";

/** สร้างโมเดลด้วย makeModel แล้วอ่านค่าที่ได้กลับมา (ไม่เรียก API) */
function checkOne(temperature: number): ChatGroq {
  let model: unknown;
  try {
    model = lesson.makeModel(temperature);
  } catch (error) {
    // stub (todo) ต้องไหลออกไปให้ run-lesson พิมพ์ 📝 ไม่ใช่ ❌
    if (error instanceof TodoError) throw error;
    if (/without 'new'|without new/i.test(String((error as Error)?.message ?? error))) {
      fail("ต้องสร้างโมเดลด้วย new ChatGroq({...}) ไม่ใช่เรียก ChatGroq({...}) เฉยๆ");
    }
    throw error;
  }

  if (!(model instanceof ChatGroq)) {
    fail(`makeModel ต้องคืนโมเดล ChatGroq แต่ได้ ${typeof model} — สร้างด้วย new ChatGroq({...}) แล้วคืนออกมา`);
  }
  if (typeof model.temperature !== "number") {
    fail(`temperature ของโมเดลต้องเป็นตัวเลข (number) แต่ได้ ${typeof model.temperature}`);
  }
  if (model.temperature !== temperature) {
    fail(`ส่ง temperature ${temperature} เข้าไป แต่โมเดลมีค่า ${model.temperature}: ต้องส่งค่าจากพารามิเตอร์เข้า option ชื่อ temperature ตรงๆ`);
  }
  if (typeof model.maxTokens !== "number" || model.maxTokens <= 0) {
    fail("โมเดลต้องตั้ง maxTokens ไว้ด้วย (เช่น 100) เพื่อจำกัดความยาวคำตอบ");
  }
  if (model.model !== MODEL) {
    fail(`ชื่อโมเดลต้องเป็น "${MODEL}" เขียนให้ตรงกับตัวอย่าง`);
  }
  return model;
}

/** รูปแบบโค้ดของข้อนี้: ค่าความสุ่มต้องมาจากพารามิเตอร์ ไม่ใช่ค่าตายตัวหรือข้อความ */
function checkSource(): void {
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (/temperature\s*:\s*["'`]/.test(source)) {
    fail("temperature ต้องเป็นตัวเลข (number) ไม่ใช่ข้อความ");
  }
  if (/temperature\s*:\s*[-+]?(?:\d|\.\d)/.test(source)) {
    fail("ห้ามใส่ตัวเลข temperature ตายตัวในโค้ด: ต้องใช้ค่าที่รับมาจากพารามิเตอร์ temperature");
  }
}

exercise(1, "สร้างโมเดลที่ปรับความสุ่มของคำตอบได้", async () => {
  // เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const model = checkOne(0);
  checkOne(0.7);
  checkOne(1);

  // ตรวจรูปแบบโค้ดของข้อนี้
  checkSource();

  // สุดท้ายยิงจริงหนึ่งครั้งด้วย temperature 0 แล้วดูว่ามีคำตอบกลับมา
  const answer = await model.invoke("ตอบคำเดียวว่า ok");
  expectString(answer.content, "content ของคำตอบ");
});
