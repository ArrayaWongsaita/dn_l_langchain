// บทที่ 26: ส่งผลเครื่องมือกลับไปให้โมเดล
// ฝึกปิดวงจรเรียกเครื่องมือด้วยมือ: รันเครื่องมือเอง แล้วส่งผลกลับไปให้โมเดลตอบ
//
// บทที่แล้วโมเดลบอกว่า "อยากเรียก add" แต่ยังไม่มีอะไรถูกรันให้
// เราจึงต้องรันเครื่องมือเองด้วย args ที่โมเดลส่งมา
// ผลที่ได้ต้องห่อเป็น ToolMessage ที่พก tool_call_id ของคำขอเดิมไว้
// แล้วส่งคำถาม คำตอบที่ขอเครื่องมือ และผลของเครื่องมือ กลับไปให้โมเดลอีกครั้งเพื่อรับคำตอบสุดท้าย
//
// วิธีรัน: pnpm lesson 26

import { HumanMessage, ToolMessage } from "@langchain/core/messages";
import type { AIMessage } from "@langchain/core/messages";
import { tool } from "@langchain/core/tools";
import { ChatGroq } from "@langchain/groq";
import { z } from "zod";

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

// ให้มาแล้ว: pickCall คือคำตอบของบทที่ 25 — คำขอเรียกเครื่องมืออันแรกพร้อม id
export function pickCall(message: AIMessage) {
  return message.tool_calls?.[0];
}

export async function example() {
  const question = "12 บวก 30 ได้เท่าไร";
  const withTools = model.bindTools([addTool]);
  const aiMessage = await withTools.invoke(question);

  const call = pickCall(aiMessage);
  if (!call) {
    console.log("โมเดลไม่ได้ขอเรียกเครื่องมือ ลองรันอีกครั้ง");
    return;
  }

  // 1) รันเครื่องมือเองด้วย args ที่โมเดลส่งมา
  const result = await addTool.invoke(call.args);
  console.log("ผลของเครื่องมือ →", result);

  // 2) ห่อผลเป็น ToolMessage ที่อ้างถึงคำขอเดิมด้วย id
  const toolMessage = new ToolMessage({
    content: result,
    tool_call_id: call.id,
  });

  // 3) ส่งคำถาม คำตอบที่ขอเครื่องมือ และผลของเครื่องมือ กลับไปให้โมเดล
  const final = await withTools.invoke([new HumanMessage(question), aiMessage, toolMessage]);
  console.log("คำตอบสุดท้าย →", final.content);
}

// ข้อ 1: เขียน makeToolMessage(call, result) ให้ห่อผลของเครื่องมือเป็น ToolMessage ที่ผูกกับคำขอเดิม
// แนวทาง: ใช้ id ของคำขอเป็นตัวผูกผลกับคำขอ ใส่ผลลัพธ์เป็นเนื้อข้อความ และบอกชื่อเครื่องมือไปด้วย; ถ้าคำขอไม่มี id ต้องโยน Error ออกมา
export function makeToolMessage(
  call: { id?: string; name: string; args: Record<string, unknown> },
  result: string,
): ToolMessage {
  if (!call.id) throw new Error("tool call ไม่มี id");
  return new ToolMessage({
    content: result,
    tool_call_id: call.id,
    name: call.name,
  });
}
