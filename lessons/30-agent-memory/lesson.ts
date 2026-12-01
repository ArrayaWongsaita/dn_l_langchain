// บทที่ 30: agent จำบทสนทนา
// ฝึกให้ agent จำเรื่องที่คุยกันข้ามการเรียกแต่ละครั้ง ด้วย checkpointer และ thread
//
// agent ที่ไม่มีที่เก็บความจำจะเริ่มจากศูนย์ทุกครั้ง แม้จะใช้ object เดิม
// checkpointer คือที่เก็บสถานะบทสนทนาของ agent ไว้หลังจบแต่ละรอบ
// ตอน invoke เราบอกได้ว่าจะคุยต่อใน thread ไหน: thread เดิมเห็นข้อความเก่า ส่วน thread ใหม่เริ่มจากศูนย์
//
// วิธีรัน: pnpm lesson 30

import { createAgent } from "langchain";
import { ChatGroq } from "@langchain/groq";
import { MemorySaver } from "@langchain/langgraph";
// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07)
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 200 });

// ให้มาแล้ว: ที่เก็บความจำของ agent (บทนี้)
export const checkpointer = new MemorySaver();

// ให้มาแล้ว: สร้าง agent สำหรับบทสนทนา — ไม่มีเครื่องมือ มีความจำใหม่ และคำสั่งภาษาไทย
export function makeChatAgent() {
  return createAgent({
    model,
    tools: [],
    systemPrompt: "คุณเป็นผู้ช่วยที่ตอบภาษาไทยสั้นๆ และจำสิ่งที่ผู้ใช้บอกไว้ในบทสนทนา",
    checkpointer: new MemorySaver(),
  });
}

// ให้มาแล้ว: อ่านข้อความสุดท้าย (คำตอบของ agent) จากผลของ invoke
function lastText(result: { messages: { content: unknown }[] }): string {
  const content = result.messages[result.messages.length - 1]?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : String((part as { text?: unknown })?.text ?? "")))
      .join(" ");
  }
  return String(content ?? "");
}
export async function example() {
  const agent = createAgent({
    model,
    tools: [],
    checkpointer,
    systemPrompt: "คุณเป็นผู้ช่วยที่ตอบภาษาไทยสั้นๆ",
  });

  const first = await agent.invoke(
    { messages: [{ role: "user", content: "ฉันชื่อมะลิ" }] },
    { configurable: { thread_id: "t1" } },
  );
  console.log("t1 รอบแรก →", lastText(first));

  const remembered = await agent.invoke(
    { messages: [{ role: "user", content: "ฉันชื่ออะไร" }] },
    { configurable: { thread_id: "t1" } },
  );
  console.log("t1 ถามอีกครั้ง →", lastText(remembered));

  const fresh = await agent.invoke(
    { messages: [{ role: "user", content: "ฉันชื่ออะไร" }] },
    { configurable: { thread_id: "t2" } },
  );
  console.log("t2 thread ใหม่ →", lastText(fresh));
}

// ข้อ 1: เขียน chat(agent, threadId, text) ให้ส่งข้อความไปหา agent ใน thread ที่ระบุ แล้วคืนข้อความสุดท้ายที่ agent ตอบ
// แนวทาง: เรียก agent.invoke ด้วยข้อความของผู้ใช้ พร้อมบอกว่าคุยใน thread ไหนผ่านอาร์กิวเมนต์ที่สอง แล้วอ่านคำตอบสุดท้ายจากผลที่ได้ (ใช้ lastText ที่ให้มา)
export async function chat(agent: ReturnType<typeof makeChatAgent>, threadId: string, text: string): Promise<string> {
  const result = await agent.invoke(
    { messages: [{ role: "user", content: text }] },
    { configurable: { thread_id: threadId } },
  );
  return lastText(result);
}
