// บทที่ 27: agent วนใช้เครื่องมือเอง
// ฝึกใช้ createAgent ให้ทำงานแทนวงจรในบทที่ 26
//
// บทที่แล้วเรารันเครื่องมือและส่งผลกลับไปเองทีละขั้น
// createAgent({ model, tools }) รับเครื่องมือทั้งชุดแล้ววนขั้นตอนนั้นให้จนโมเดลตอบ
// agent.invoke({ messages }) คืน state ที่มี messages ครบ และข้อความสุดท้ายคือคำตอบ
// เราไม่ต้องอ่าน tool_calls เองอีก แต่ยังต้องเลือกเครื่องมือให้เหมาะกับงาน
//
// วิธีรัน: pnpm lesson 27

import { createAgent } from "langchain";
import { tool } from "@langchain/core/tools";
import { ChatGroq } from "@langchain/groq";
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

export async function example() {
  const agent = createAgent({ model, tools: [addTool] });
  const result = await agent.invoke({
    messages: [{ role: "user", content: "12 บวก 30 ได้เท่าไร" }],
  });

  const last = result.messages[result.messages.length - 1];
  console.log("คำตอบสุดท้าย →", last.content);
}

// ข้อ 1: เขียน makeAgent() ให้คืน agent ที่มีสองเครื่องมือ: addTool ที่ให้มา และ multiplyTool ที่คุณสร้างในข้อนี้ (ชื่อ "multiply" รับ a กับ b เป็น number คืนผลคูณเป็นข้อความ) พร้อม systemPrompt ภาษาไทยที่บอกให้ใช้เครื่องมือคิดเลข
// แนวทาง: สร้าง multiplyTool ด้วย tool(...) แบบเดียวกับ addTool แล้วส่งทั้งสองตัวใน tools ของ createAgent; ใส่ systemPrompt สั้นๆ ที่สั่งให้ใช้เครื่องมือเมื่อต้องคำนวณ
export function makeAgent() {
  const multiplyTool = tool(async ({ a, b }) => String(a * b), {
    name: "multiply",
    description: "คูณเลขสองจำนวน",
    schema: z.object({
      a: z.number().describe("จำนวนแรก"),
      b: z.number().describe("จำนวนที่สอง"),
    }),
  });

  return createAgent({
    model,
    tools: [addTool, multiplyTool],
    systemPrompt: "คุณเป็นผู้ช่วยคำนวณ: บวกให้ใช้ add คูณให้ใช้ multiply ทุกครั้ง แล้วตอบสั้นๆ",
  });
}
