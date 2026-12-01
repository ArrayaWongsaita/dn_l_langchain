// บทที่ 08: ผลที่ได้คือ AIMessage
// ฝึกอ่านข้อความที่โมเดลตอบ: content กับ usage_metadata
//
// บทที่แล้วได้ object กลับมาทั้งก้อน แต่ยังไม่ได้เปิดดูข้างใน
// ผลที่ invoke คืนมาเป็น AIMessage: เนื้อคำตอบอยู่ใน .content
// .usage_metadata บอกจำนวน token ที่ใช้: input_tokens, output_tokens และ total_tokens
// .response_metadata เก็บรายละเอียดจากผู้ให้บริการ เช่น finish_reason
//
// วิธีรัน: pnpm lesson 08

import { AIMessage } from "@langchain/core/messages";
import { ChatGroq } from "@langchain/groq";
import { todo } from "../../src/lib/lesson.ts";

// ให้มาแล้ว: ฟังก์ชันนี้คือคำตอบของบทที่ 07 — เรียกโมเดลด้วย LangChain แล้วคืนข้อความทั้งก้อน
export async function askMessage(question: string): Promise<AIMessage> {
  const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 100 });
  return model.invoke(question);
}

export async function example() {
  const message = await askMessage("ทักทายสั้นๆ 1 ประโยค");
  console.log("content →", message.content);
  console.log("typeof content →", typeof message.content);
  console.log("total_tokens →", message.usage_metadata?.total_tokens);
}

// ข้อ 1: เขียน summarize(message) ให้คืนข้อความของคำตอบและจำนวน token รวม
// แนวทาง: อ่านจากสอง property ของ AIMessage (ข้อความกับจำนวน token) และเผื่อไว้ว่าจำนวน token อาจไม่ติดมากับข้อความ
export function summarize(message: AIMessage): { text: string; totalTokens: number } {
  // 👉 เขียนโค้ดใต้บรรทัดนี้ (แล้วลบ return todo() ออก)
  return todo();
}
