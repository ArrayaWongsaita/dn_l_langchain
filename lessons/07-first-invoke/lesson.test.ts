// ตัวตรวจของบท 07: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { AIMessage } from "@langchain/core/messages";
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

/** รูปแบบโค้ดของข้อนี้: ต้องสร้าง ChatGroq จาก @langchain/groq และเรียก .invoke ด้วยคำถามที่รับมา */
function checkSource(): void {
  // import อยู่บนหัวไฟล์: อ่านทั้งไฟล์ แต่ตรวจโค้ดของข้อจากส่วนใต้ "ข้อ 1:" เท่านั้น
  const text = readSource(LESSON_FILE);
  const file = stripComments(text);
  const source = stripComments(exerciseSource(text, 1));
  if (/from\s+["']axios["']/.test(file)) {
    fail("บทนี้ใช้ LangChain แทน axios: ตัด import axios ออก แล้วสร้าง ChatGroq แทน");
  }
  if (/@langchain\/openai/.test(file)) {
    fail('ต้องใช้ ChatGroq จาก "@langchain/groq" ไม่ใช่ ChatOpenAI จาก "@langchain/openai"');
  }
  if (!/import\s*\{[^}]*\bChatGroq\b[^}]*\}\s*from\s*["']@langchain\/groq["']/.test(file)) {
    fail('ต้อง import { ChatGroq } จาก "@langchain/groq"');
  }
  if (!/\bnew\s+ChatGroq\s*\(/.test(source)) {
    fail("ต้องสร้างโมเดลด้วย new ChatGroq({...}) ไม่ใช่เรียก ChatGroq({...}) เฉยๆ");
  }
  if (!/\.invoke\s*\(/.test(source)) {
    fail("ต้องเรียกโมเดลด้วย .invoke(...) แล้วคืนผลที่ได้");
  }
  if (/\.invoke\s*\(\s*\)/.test(source)) {
    fail("ต้องส่งคำถามเข้าไปใน invoke(...) ด้วย ไม่ใช่เรียกเปล่าๆ");
  }
  if (/\.invoke\s*\(\s*["'`]/.test(source)) {
    fail("คำถามต้องมาจากพารามิเตอร์ question ไม่ใช่ข้อความตายตัว");
  }
  if (!source.includes("qwen/qwen3.8-27b")) {
    fail('ชื่อโมเดลต้องเป็น "qwen/qwen3.8-27b" เขียนให้ตรงกับตัวอย่าง');
  }
}

/** ผลของ invoke ต้องเป็น AIMessage (object) ไม่ใช่ string */
function isAiMessage(value: unknown): boolean {
  // isInstance ของ @langchain/core ตรวจชนิดข้อความให้ ไม่ขึ้นกับว่า object มาจากโมดูลเดียวกันหรือไม่
  return value instanceof AIMessage || AIMessage.isInstance(value);
}

/** เรียก ask ของผู้เรียนหนึ่งครั้ง (คำขอจริงครั้งเดียวของข้อนี้) แล้วคืนผลทั้งก้อน */
async function askOnce(): Promise<unknown> {
  try {
    return await lesson.ask("ตอบคำเดียวว่า ok");
  } catch (error) {
    // stub (todo) ต้องไหลออกไปให้ run-lesson พิมพ์ 📝 ไม่ใช่ ❌
    if (error instanceof TodoError) throw error;
    // เรียกจริงไม่ผ่าน: ถ้าโค้ดยังผิดรูปแบบ ข้อความจาก checkSource จะตรงสาเหตุกว่า error ดิบ
    checkSource();
    throw error;
  }
}

exercise(1, "เรียกโมเดลด้วย ChatGroq แล้วคืนผลทั้งก้อน", async () => {
  // เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const result = await askOnce();

  // ตรวจรูปแบบโค้ดของข้อนี้
  checkSource();

  if (typeof result === "string") {
    fail("ได้ข้อความธรรมดา ต้องคืนผลทั้งก้อน (AIMessage) ยังไม่ต้องดึง .content");
  }
  if (!isAiMessage(result)) {
    fail("ต้องคืนผลที่ invoke ให้มาทั้งก้อน (AIMessage) ไม่ใช่ค่าชนิดอื่น");
  }

  const content = (result as { content?: unknown }).content;
  if (typeof content !== "string" || content.trim() === "") {
    fail("ข้อความที่โมเดลตอบต้องมี content เป็นข้อความที่ไม่ว่าง");
  }
});
