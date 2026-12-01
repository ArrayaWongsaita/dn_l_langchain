// บทที่ 17: ต่อเป็น chain
// ฝึกต่อ prompt, model และ parser เป็น chain เดียว แล้วเรียกทั้ง chain ในครั้งเดียว
//
// แต่ละขั้น (แม่แบบคำสั่ง, โมเดล, output parser) เป็น Runnable ที่รับค่าหนึ่งอย่างแล้วคืนอีกอย่างหนึ่ง
// chain คือการเอาขั้นตอนเหล่านี้มาต่อกันเป็นสายด้วย .pipe แล้วเรียกทั้งสายในครั้งเดียว
// ข้อมูลไหลจากขั้นแรกไปขั้นสุดท้าย: แม่แบบเติมค่า → โมเดลตอบ → parser แปลงเป็นข้อความ
//
// วิธีรัน: pnpm lesson 17

import { StringOutputParser } from "@langchain/core/output_parsers";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import type { Runnable } from "@langchain/core/runnables";
import { ChatGroq } from "@langchain/groq";
import { todo } from "../../src/lib/lesson.ts";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07) — สร้างครั้งเดียวแล้วใช้ได้ทุกที่
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 100 });

// ให้มาแล้ว: แม่แบบคำสั่งของบอทแปลภาษา (บทที่ 14) — ช่อง {language} กับ {text} เติมตอนเรียก
export const prompt = ChatPromptTemplate.fromMessages([
  ["system", "คุณเป็นนักแปล แปลข้อความของผู้ใช้เป็นภาษา{language} ตอบเฉพาะคำแปล"],
  ["human", "{text}"],
]);

export async function example() {
  const values = { language: "อังกฤษ", text: "วันนี้อากาศดี" };

  // สามขั้นตอนที่เราต้องทำเองเมื่อยังไม่มี chain — chain จะทำทั้งสามขั้นนี้ให้ในครั้งเดียว
  const messages = await prompt.formatMessages(values);
  const message = await model.invoke(messages);
  const text = await new StringOutputParser().invoke(message);

  console.log("คำตอบทีละขั้น →", text);
  console.log("สามขั้นนี้คือสิ่งที่ chain ทำแทนเราทั้งหมด");
}

// โค้ด LangChain รุ่นใหม่มักเขียน agent ด้วยวิธีอื่น (จะเห็นในบทหลัง)
// แต่การต่อขั้นตอนด้วย .pipe แบบนี้ยังเป็นพื้นฐานของทุกอย่าง

// ข้อ 1: เขียน makeChain() ให้ต่อ prompt, model และ StringOutputParser เป็น chain เดียว แล้วคืน chain นั้น
// แนวทาง: ใช้ .pipe ต่อทั้งสามขั้นตามลำดับที่ข้อมูลไหล (prompt → model → parser) แล้วคืน chain ที่ได้ โดยไม่ต้องเรียก invoke
export function makeChain(): Runnable<{ language: string; text: string }, string> {
  // 👉 เขียนโค้ดใต้บรรทัดนี้ (แล้วลบ return todo() ออก)
  return todo();
}
