// บทที่ 07: เรียกโมเดลครั้งแรกด้วย LangChain
// ฝึกสร้าง ChatGroq และเรียก model.invoke
//
// บท 01–06 เราประกอบ HTTP request เองทั้ง url, header และ body
// LangChain ห่อการเรียกนั้นไว้ใน object: เราบอกแค่ชื่อโมเดล ที่เหลือมันจัดการให้
// key อ่านจาก GROQ_API_KEY ให้เอง ไม่ต้องส่ง header เอง
// แพ็กเกจ langchain, @langchain/core และ @langchain/groq ติดตั้งไว้แล้ว
// invoke() คือการยิงคำขอจริง — แทน axios.post ที่เราประกอบเองในบทก่อนๆ
//
// วิธีรัน: pnpm lesson 07

import { ChatGroq } from "@langchain/groq";
import { todo } from "../../src/lib/lesson.ts";

export async function example() {
  const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 100 });
  const response = await model.invoke("ทักทายสั้นๆ 1 ประโยค");
  // ผลที่ได้เป็น object (AIMessage) ไม่ใช่ string — บทที่ 08 ค่อยเปิดดูข้างใน
  console.log("ผลที่ invoke คืนมาทั้งก้อน:");
  console.dir(response, { depth: 1 });
}

// ข้อ 1: เขียน ask(question) ให้ถามโมเดลด้วย LangChain แล้วคืนผลที่ได้ทั้งก้อน
// แนวทาง: ใช้โมเดลตัวเดียวกับตัวอย่าง (ชื่อเขียนให้ตรงเป๊ะ) ตั้ง maxTokens 100 เพื่อประหยัดโควตา ให้คำถามมาจากพารามิเตอร์ question แล้วคืนผลที่ invoke ให้มาทั้งก้อน
export async function ask(question: string) {
  // 👉 เขียนโค้ดใต้บรรทัดนี้ (แล้วลบ return todo() ออก)
  return todo();
}
