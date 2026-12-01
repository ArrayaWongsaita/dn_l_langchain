// บทที่ 32: middleware ตัวแรก
// ฝึกสร้าง middleware ด้วย createMiddleware และใช้ hook beforeModel
//
// agent เรียกโมเดลหลายรอบ: รอบหนึ่งขอเครื่องมือ อีกรอบตอบคำถาม
// middleware คือ object ที่ส่งให้ createAgent เพื่อแทรกโค้ดในจังหวะต่างๆ ของ agent
// createMiddleware({ name, beforeModel }) สร้าง middleware ที่มีชื่อและ hook beforeModel
// beforeModel ถูกเรียกก่อนโมเดลทุกครั้ง และได้ state ที่มี messages ของบทสนทนา
// จังหวะนี้ใช้บันทึกสิ่งที่เกิดขึ้นได้ โดยไม่ต้องแก้โค้ดของ agent
//
// วิธีรัน: pnpm lesson 32

import { createAgent, createMiddleware } from "langchain";
import { ChatGroq } from "@langchain/groq";
import { tool } from "@langchain/core/tools";
import { z } from "zod";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07)
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 300 });

// ให้มาแล้ว: addTool คือคำตอบของบทที่ 24 — เครื่องมือบวกเลขสองจำนวน
export const addTool = tool(async ({ a, b }) => String(a + b), {
  name: "add",
  description: "บวกเลขสองจำนวน",
  schema: z.object({
    a: z.number().describe("จำนวนแรก"),
    b: z.number().describe("จำนวนที่สอง"),
  }),
});

// ให้มาแล้ว: middleware ที่พิมพ์ข้อความก่อนโมเดลถูกเรียกทุกครั้ง
export const timingMiddleware = createMiddleware({
  name: "TimingMiddleware",
  beforeModel: (state) => {
    console.log(`→ เรียกโมเดล (มี ${state.messages.length} ข้อความ)`);
  },
});

export async function example() {
  const agent = createAgent({
    model,
    tools: [addTool],
    middleware: [timingMiddleware],
  });

  const result = await agent.invoke({
    messages: [{ role: "user", content: "12 บวก 30" }],
  });

  const last = result.messages[result.messages.length - 1];
  console.log("คำตอบสุดท้าย →", last.content);
}

// ข้อ 1: เขียน makeCounter() ให้คืน object ที่มี middleware กับ count โดย middleware สร้างด้วย createMiddleware มี hook beforeModel นับจำนวนครั้งที่โมเดลถูกเรียก และ count เป็นฟังก์ชันที่คืนจำนวนครั้งนั้น ส่วน makeCounter() แต่ละครั้งต้องได้ตัวนับใหม่ที่แยกจากกัน
// แนวทาง: ให้ hook beforeModel เพิ่มตัวนับทุกครั้งที่ถูกเรียก และให้ count อ่านค่าล่าสุดจากตัวนับเดียวกัน โดยเก็บตัวนับไว้ในขอบเขตของ makeCounter() เพื่อให้แต่ละครั้งได้ตัวนับใหม่
export function makeCounter() {
  let calls = 0;
  const middleware = createMiddleware({
    name: "ModelCallCounter",
    beforeModel: () => {
      calls += 1;
    },
  });
  return { middleware, count: () => calls };
}
