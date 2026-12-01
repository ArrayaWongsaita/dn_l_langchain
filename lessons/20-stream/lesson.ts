// บทที่ 20: ตอบทีละคำ
// ฝึกขอคำตอบแบบไหลมาทีละส่วนด้วย model.stream แล้วอ่านด้วย for await
//
// model.invoke รอจนโมเดลเขียนจบแล้วคืนข้อความทั้งก้อนในครั้งเดียว
// model.stream คืน async iterable ที่ปล่อย chunk ออกมาทีละส่วนขณะโมเดลยังเขียนอยู่
// แต่ละ chunk มี .content เป็นข้อความส่วนสั้นๆ ที่เพิ่งมาถึง
// อ่านด้วย for await ... of ได้ทันที ไม่ต้องรอให้คำตอบจบก่อน
//
// วิธีรัน: pnpm lesson 20

import type { AIMessageChunk } from "@langchain/core/messages";
import { ChatGroq } from "@langchain/groq";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07) — สร้างครั้งเดียวแล้วใช้ได้ทุกที่
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 100 });

export async function example() {
  const stream = await model.stream("นับ 1 ถึง 5");

  let count = 0;
  for await (const chunk of stream) {
    process.stdout.write(String(chunk.content));
    count += 1;
  }
  console.log(`\nได้ ${count} chunk`);
}

// ข้อ 1: เขียน collect(stream) ให้อ่านทุก chunk จาก stream ที่รับเข้ามา แล้วคืนข้อความเต็มกับจำนวน chunk
// แนวทาง: เปิด stream ที่รับมาทีละ chunk, ต่อ content ของแต่ละ chunk เข้าไปในข้อความ, นับจำนวน chunk ที่อ่านได้ แล้วคืนทั้งสองค่าหลัง stream จบ
export async function collect(stream: AsyncIterable<AIMessageChunk>): Promise<{ text: string; chunks: number }> {
  let text = "";
  let chunks = 0;
  for await (const chunk of stream) {
    text += String(chunk.content);
    chunks += 1;
  }
  return { text, chunks };
}
