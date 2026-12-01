// บทที่ 28: อ่านขั้นตอนที่ agent ทำ
// ฝึกไล่ messages ที่ agent คืนมา เพื่อดูว่าเกิดอะไรขึ้นก่อนได้คำตอบ
//
// agent.invoke(...) ไม่ได้คืนแค่คำตอบสุดท้าย แต่คืน messages ทั้งบทสนทนา
// ข้างในมีคำถามของผู้ใช้ คำตอบของโมเดล (บางอันมีคำขอเรียกเครื่องมือ) ผลของเครื่องมือ และคำตอบสุดท้าย
// แต่ละข้อความบอกชนิดของตัวเอง และข้อความของโมเดลอาจพกคำขอเรียกเครื่องมือมาด้วย
// ไล่ดูให้ครบจะรู้ว่า agent ใช้เครื่องมืออะไรไปบ้าง
//
// วิธีรัน: pnpm lesson 28

import { createAgent } from "langchain";
import { AIMessage } from "@langchain/core/messages";
import type { BaseMessage } from "@langchain/core/messages";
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

// ให้มาแล้ว: agent จากบทที่ 27 — วนเรียก add เองจนได้คำตอบ
export const agent = createAgent({ model, tools: [addTool] });

export async function example() {
  const result = await agent.invoke({
    messages: [{ role: "user", content: "12 บวก 30 ได้เท่าไร" }],
  });

  for (const message of result.messages) {
    const text = typeof message.content === "string" ? message.content : (JSON.stringify(message.content) ?? "");
    const names = AIMessage.isInstance(message) ? (message.tool_calls ?? []).map((call) => call.name) : [];
    const calls = names.length > 0 ? ` | เรียกเครื่องมือ: ${names.join(", ")}` : "";
    const preview = text.slice(0, 60) || "(ไม่มีข้อความ)";
    console.log(`${message.type}: ${preview}${calls}`);
  }
}

// ข้อ 1: เขียน toolsUsed(messages) ให้คืนชื่อเครื่องมือที่โมเดลขอเรียก เรียงตามลำดับที่พบ และถ้าชื่อซ้ำก็ใส่ซ้ำให้ครบ
// แนวทาง: ไล่ messages ทีละข้อความ ดูว่าข้อความนั้นเป็นของโมเดลหรือไม่ แล้วเก็บชื่อจากคำขอเรียกเครื่องมือของข้อความนั้น
export function toolsUsed(messages: BaseMessage[]): string[] {
  const names: string[] = [];
  for (const message of messages) {
    if (message.type !== "ai") continue;
    for (const call of (message as AIMessage).tool_calls ?? []) {
      names.push(call.name);
    }
  }
  return names;
}
