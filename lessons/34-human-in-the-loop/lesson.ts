// บทที่ 34: ให้คนอนุมัติก่อนเรียกเครื่องมือ
// ฝึกใช้ humanInTheLoopMiddleware ให้ agent หยุดรอคนอนุมัติก่อนเรียกเครื่องมือที่เสี่ยง
//
// agent ที่ถือเครื่องมืออันตรายไม่ควรลงมือเองทุกครั้ง เช่นเครื่องมือลบไฟล์
// humanInTheLoopMiddleware สั่งให้ agent หยุดก่อนเรียกเครื่องมือที่ระบุไว้ใน interruptOn
// ตอนหยุด ผลที่ได้จะมี __interrupt__ บอกว่ามีอะไรค้างรออนุมัติ และคนตรวจเลือกได้ว่าจะ approve, reject หรือ edit
// แล้วเราเรียก agent อีกครั้งด้วย new Command({ resume: { decisions: [...] } }) เพื่อทำต่อจากจุดที่หยุด
// การหยุดกลางทางต้องมีความจำของ thread (checkpointer) จึงกลับมาทำต่อได้
//
// วิธีรัน: pnpm lesson 34

import { createAgent, humanInTheLoopMiddleware } from "langchain";
import { ChatGroq } from "@langchain/groq";
import { Command, MemorySaver } from "@langchain/langgraph";
import { tool } from "@langchain/core/tools";
import { z } from "zod";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07)
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 300 });

// ให้มาแล้ว: ที่เก็บความจำของ agent (บทที่ 30) — จำเป็นเมื่อหยุดแล้วต้องกลับมาทำต่อ
export const checkpointer = new MemorySaver();

// ให้มาแล้ว: เครื่องมือลบไฟล์ที่แค่จำลองผล (ไม่ได้ลบอะไรจริง)
export const deleteFileTool = tool(async ({ name }) => `ลบ ${name} แล้ว (จำลอง)`, {
  name: "delete_file",
  description: "ลบไฟล์หนึ่งไฟล์ตามชื่อ (จำลอง ไม่ได้ลบจริง)",
  schema: z.object({ name: z.string().describe("ชื่อไฟล์ที่จะลบ") }),
});

export async function example() {
  const agent = createAgent({
    model,
    tools: [deleteFileTool],
    checkpointer,
    systemPrompt: "ต้องเรียกเครื่องมือ delete_file ทุกครั้งที่ผู้ใช้ขอให้ลบไฟล์ ห้ามตอบเอง",
    middleware: [humanInTheLoopMiddleware({ interruptOn: { delete_file: true } })],
  });
  const thread = { configurable: { thread_id: "hitl" } };

  // รอบแรก: agent ขอเรียก delete_file แล้วหยุดรออนุมัติ
  const stopped = await agent.invoke({ messages: [{ role: "user", content: "ลบไฟล์ a.txt" }] }, thread);
  const interrupts = (stopped as unknown as { __interrupt__?: { value?: unknown }[] }).__interrupt__;
  console.log("หยุดรออนุมัติ:", (interrupts?.length ?? 0) > 0);
  console.log("สิ่งที่ค้างรออนุมัติ:", JSON.stringify(interrupts?.[0]?.value));
  if (!interrupts?.length) {
    console.log("รอบนี้โมเดลไม่ได้ขอเรียก delete_file จึงไม่มีอะไรให้อนุมัติ ลองรัน `pnpm lesson 34` ใหม่");
    return;
  }

  // รอบสอง: คนตรวจอนุมัติ agent จึงเรียกเครื่องมือแล้วตอบ
  const done = await agent.invoke(new Command({ resume: { decisions: [{ type: "approve" }] } }), thread);
  console.log("หลังอนุมัติ →", done.messages[done.messages.length - 1]?.content);
}

// ข้อ 1: เขียน pendingToolName(result) ให้คืนชื่อเครื่องมือที่กำลังรออนุมัติจากผลของ agent
// ถ้าผลนั้นไม่ได้หยุดรออนุมัติ หรือไม่มีเครื่องมือค้างอยู่ ให้คืน undefined
// แนวทาง: ดู JSON ที่ตัวอย่างพิมพ์ออกมา แล้วหารายการเครื่องมือที่ค้างอยู่ข้างใน __interrupt__; ผลที่รับเข้ามาเป็น unknown ต้องบอกรูปร่างก่อนอ่าน และคืน undefined เมื่อไม่มีอะไรรออยู่
export function pendingToolName(result: unknown): string | undefined {
  const stopped = result as { __interrupt__?: { value?: { actionRequests?: { name?: unknown }[] } }[] };
  const pending = stopped.__interrupt__?.[0]?.value?.actionRequests?.[0];
  if (typeof pending?.name !== "string") return undefined;
  return pending.name;
}
