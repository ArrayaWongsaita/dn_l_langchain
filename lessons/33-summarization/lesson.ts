// บทที่ 33: ย่อบทสนทนายาว
// ฝึกใช้ summarizationMiddleware ให้ agent สรุปประวัติเก่าเมื่อบทสนทนายาวขึ้น
//
// ยิ่งคุยกันหลายรอบ ข้อความใน state ก็ยิ่งเพิ่ม และค่า token (บทที่ 12) ก็ยิ่งสูง
// summarizationMiddleware ทำงานก่อนเรียกโมเดล: พอประวัติถึงเกณฑ์ที่ตั้งไว้
// มันจะให้โมเดลสรุปข้อความเก่า แล้วแทนที่ด้วยข้อความสรุปหนึ่งข้อความ
// ส่วนข้อความล่าสุดจำนวนหนึ่งยังเก็บไว้เหมือนเดิม
//
// วิธีรัน: pnpm lesson 33

import { createAgent, summarizationMiddleware } from "langchain";
import { ChatGroq } from "@langchain/groq";
import { MemorySaver } from "@langchain/langgraph";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07)
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 200 });

// ให้มาแล้ว: ที่เก็บความจำของ agent (บทที่ 30)
export const checkpointer = new MemorySaver();

// ให้มาแล้ว: อ่านข้อความทั้งหมดใน state ของ agent จาก thread ที่ระบุ
// (getState ของ agent v1 ประกาศชนิดเป็น never จึงต้องบอกรูปร่างที่ต้องการเอง)
async function readMessages(agent: unknown, threadId: string) {
  const reader = agent as {
    getState(config: { configurable: { thread_id: string } }): Promise<{ values: { messages: { content: unknown }[] } }>;
  };
  const state = await reader.getState({ configurable: { thread_id: threadId } });
  return state.values.messages;
}

export async function example() {
  const agent = createAgent({
    model,
    tools: [],
    checkpointer,
    systemPrompt: "ตอบสั้นมาก",
    middleware: [
      summarizationMiddleware({
        model,
        trigger: { messages: 4 },
        keep: { messages: 3 },
      }),
    ],
  });

  const threadId = "s1";
  const turns = ["สวัสดี", "ฉันชื่อมะลิ", "วันนี้อากาศร้อนไหม", "ขอบคุณ"];
  for (const text of turns) {
    await agent.invoke({ messages: [{ role: "user", content: text }] }, { configurable: { thread_id: threadId } });
  }

  const messages = await readMessages(agent, threadId);
  console.log(`ส่งไป ${turns.length * 2} ข้อความ แต่ state เก็บ ${messages.length} ข้อความ`);
  console.log("ข้อความแรกใน state →", String(messages[0]?.content ?? ""));
}

// ข้อ 1: เขียน makeSummarizingAgent() ให้คืน agent ที่ใช้ model และ checkpointer ที่ให้มา
// เริ่มย่อเมื่อประวัติมี 5 ข้อความ (มากกว่า 4) เก็บ 2 ข้อความล่าสุด และให้ตอบสั้นมาก
// แนวทาง: สร้าง agent เหมือนตัวอย่าง แต่ใส่ middleware เป็น array และตั้งเกณฑ์ย่อกับจำนวนข้อความที่จะเก็บตามโจทย์
export function makeSummarizingAgent() {
  return createAgent({
    model,
    tools: [],
    checkpointer,
    systemPrompt: "ตอบสั้นมาก",
    middleware: [
      summarizationMiddleware({
        model,
        trigger: { messages: 5 },
        keep: { messages: 2 },
      }),
    ],
  });
}
