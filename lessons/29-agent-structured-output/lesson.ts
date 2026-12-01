// บทที่ 29: agent ตอบเป็น object
// ฝึกให้ agent คืนคำตอบสุดท้ายเป็น object ตาม schema ด้วย responseFormat
//
// agent ในบทที่แล้วตอบเป็นข้อความ ซึ่งต้องแกะเองถ้าจะเอาไปใช้ต่อ
// createAgent รับ responseFormat เป็น schema ของ zod ได้เหมือน withStructuredOutput ในบทที่ 19
// ผลที่ agent.invoke(...) คืนมาจะมี structuredResponse เพิ่มมาข้างๆ messages
// agent ยังวนใช้เครื่องมือจนเสร็จก่อน แล้วเราอ่านค่าที่ต้องการจาก structuredResponse ได้ตรงๆ
//
// วิธีรัน: pnpm lesson 29

import { createAgent } from "langchain";
import { tool } from "@langchain/core/tools";
import { ChatGroq } from "@langchain/groq";
import { z } from "zod";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07)
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 400 });

// ให้มาแล้ว: addTool คือคำตอบของบทที่ 24 — เครื่องมือบวกเลขสองจำนวน
export const addTool = tool(async ({ a, b }) => String(a + b), {
  name: "add",
  description: "บวกเลขสองจำนวน",
  schema: z.object({
    a: z.number().describe("จำนวนแรก"),
    b: z.number().describe("จำนวนที่สอง"),
  }),
});

// ให้มาแล้ว: schema ของคำตอบสุดท้าย (บทที่ 18)
export const AnswerSchema = z.object({
  result: z.number().describe("ผลลัพธ์ตัวเลข"),
  explanation: z.string().describe("อธิบายสั้นๆ"),
});

export async function example() {
  const agent = createAgent({
    model,
    tools: [addTool],
    responseFormat: AnswerSchema,
  });

  const result = await agent.invoke({
    messages: [{ role: "user", content: "12 บวก 30" }],
  });

  console.log("structuredResponse →", result.structuredResponse);
  console.log("typeof structuredResponse.result →", typeof result.structuredResponse?.result);
}

// ข้อ 1: เขียน makeCalcAgent() ให้คืน agent ที่ใช้ addTool กับ model ที่ให้มา และตั้ง responseFormat เป็น schema ใหม่ที่เขียนในข้อนี้ มี field expression (string) กับ result (number) พร้อม .describe() ทั้งสอง field
// แนวทาง: นิยาม schema ด้วย z.object เก็บใส่ตัวแปรก่อน แล้วส่งเข้า createAgent ต่อจาก model กับ tools; ชื่อ key ต้องเป็น responseFormat ตรงตัว
export function makeCalcAgent() {
  const CalcSchema = z.object({
    expression: z.string().describe("นิพจน์ที่ต้องคำนวณ"),
    result: z.number().describe("ผลลัพธ์ตัวเลข"),
  });

  return createAgent({
    model,
    tools: [addTool],
    responseFormat: CalcSchema,
  });
}
