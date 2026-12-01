// บทที่ 25: โมเดลขอเรียกเครื่องมือ
// ฝึกบอกโมเดลว่ามีเครื่องมืออะไรให้ใช้ แล้วอ่านว่าโมเดลขอเรียกอะไรจาก tool_calls
//
// model.bindTools([...]) แนบรายการเครื่องมือไปกับคำขอ แต่ไม่ได้รันเครื่องมือให้
// โมเดลจึงรู้ว่ามีอะไรให้เรียก และตอบกลับมาเป็น AIMessage
// ถ้าโมเดลอยากใช้เครื่องมือ คำตอบนั้นจะมี tool_calls บอกชื่อกับค่าที่มันจะส่งให้
// บทนี้แค่อ่านคำขอ ยังไม่รันเครื่องมือและไม่ส่งผลกลับไป
//
// วิธีรัน: pnpm lesson 25

import type { AIMessage } from "@langchain/core/messages";
import { tool } from "@langchain/core/tools";
import { ChatGroq } from "@langchain/groq";
import { z } from "zod";
import { todo } from "../../src/lib/lesson.ts";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07)
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 200 });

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
  const withTools = model.bindTools([addTool]);
  const msg = await withTools.invoke("12 บวก 30 ได้เท่าไร");

  // โมเดลขอให้เรียก add — ยังไม่มีอะไรถูกรัน เราแค่อ่านคำขอ
  console.log("tool_calls →", JSON.stringify(msg.tool_calls));
  console.log("content →", JSON.stringify(msg.content));
}

// ข้อ 1: เขียน firstToolCall(message) ให้คืนคำขอเรียกเครื่องมืออันแรกแค่ name กับ args หรือ undefined เมื่อโมเดลไม่ได้ขอ
// แนวทาง: อ่าน tool_calls ของข้อความแล้วเลือกเฉพาะข้อมูลที่ต้องคืน; ถ้าไม่มีคำขอเลยต้องคืนค่าที่บอกว่าไม่มี ไม่ใช่ทำให้พัง
export function firstToolCall(message: AIMessage): { name: string; args: Record<string, unknown> } | undefined {
  // 👉 เขียนโค้ดใต้บรรทัดนี้ (แล้วลบ return todo() ออก)
  return todo();
}
