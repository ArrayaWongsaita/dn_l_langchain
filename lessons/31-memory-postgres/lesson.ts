// บทที่ 31: เก็บความจำใน Postgres
// ฝึกเก็บความจำของ agent ลงฐานข้อมูล Postgres ด้วย PostgresSaver
//
// MemorySaver เก็บความจำไว้ในหน่วยความจำของโปรเซส พอปิดโปรแกรมก็หายหมด
// PostgresSaver เก็บ checkpoint ของ agent ลงตารางใน Postgres แทน
// ครั้งแรกที่ใช้ saver ต้องเตรียมตารางให้พร้อมก่อน ไม่งั้น agent จะบันทึกความจำไม่ได้
// หลังจากนั้น agent ที่ใช้ saver ตัวเดิมจะจำบทสนทนาได้ แม้เริ่มโปรแกรมใหม่
//
// วิธีรัน: pnpm lesson 31

import { createAgent } from "langchain";
import { ChatGroq } from "@langchain/groq";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { todo } from "../../src/lib/lesson.ts";

const DEFAULT_DATABASE_URL = "postgresql://postgres:postgres@localhost:5439/langchain";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07)
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 200 });

// ให้มาแล้ว: สร้าง agent สำหรับบทสนทนา — ไม่มีเครื่องมือ ใช้ saver ที่ส่งเข้ามา
export function makeAgent(checkpointer: PostgresSaver) {
  return createAgent({
    model,
    tools: [],
    checkpointer,
    systemPrompt: "คุณเป็นผู้ช่วยที่ตอบภาษาไทยสั้นๆ และจำสิ่งที่ผู้ใช้บอกไว้ในบทสนทนา",
  });
}

// ให้มาแล้ว: อ่านข้อความสุดท้าย (คำตอบของ agent) จากผลของ invoke
export function lastText(result: { messages: { content: unknown }[] }): string {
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
  const connString = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;

  // saver ตัวแรก: เตรียมตารางแล้วคุยรอบแรกใน thread "pg-demo"
  const saverA = PostgresSaver.fromConnString(connString);
  await saverA.setup();
  const first = await makeAgent(saverA).invoke(
    { messages: [{ role: "user", content: "ฉันชื่อมะลิ" }] },
    { configurable: { thread_id: "pg-demo" } },
  );
  console.log("ก่อนรีสตาร์ท →", lastText(first));
  await saverA.end();

  // saver ตัวใหม่เปรียบเสมือนโปรเซสใหม่: อ่านความจำเดิมจากฐานข้อมูล
  const saverB = PostgresSaver.fromConnString(connString);
  await saverB.setup();
  const second = await makeAgent(saverB).invoke(
    { messages: [{ role: "user", content: "ฉันชื่ออะไร" }] },
    { configurable: { thread_id: "pg-demo" } },
  );
  console.log("หลังรีสตาร์ท →", lastText(second));
  await saverB.end();
}

// ข้อ 1: เขียน makeSaver(connString) ให้คืน PostgresSaver ที่พร้อมเก็บความจำลงฐานข้อมูลที่ระบุ
// แนวทาง: saver สร้างจาก connection string ได้เลยไม่ต้องสร้าง pool เอง และต้องรอให้การเตรียมตารางเสร็จก่อนคืน saver
export async function makeSaver(connString: string): Promise<PostgresSaver> {
  // 👉 เขียนโค้ดใต้บรรทัดนี้ (แล้วลบ return todo() ออก)
  return todo();
}
