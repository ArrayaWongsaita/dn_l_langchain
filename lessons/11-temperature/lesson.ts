// บทที่ 11: ความสุ่มของคำตอบ
// ฝึกปรับระดับความสุ่มของคำตอบด้วย temperature
//
// ถามโมเดลด้วยคำถามเดิมซ้ำๆ คำตอบมักไม่เหมือนเดิมทุกครั้ง
// เพราะโมเดลเลือกคำถัดไปจากการสุ่มตามความน่าจะเป็น ไม่ได้เลือกคำที่มั่นใจที่สุดเสมอ
// temperature คือระดับความสุ่มนั้น: 0 ให้คำตอบใกล้เดิมทุกครั้ง ค่าสูงขึ้นให้หลากหลายขึ้น
// บทนี้จึงฝึกปรับค่านี้ แล้วเทียบผลด้วยตาตัวเองว่าซ้ำหรือต่างกันแค่ไหน
//
// วิธีรัน: pnpm lesson 11

import { ChatGroq } from "@langchain/groq";
import { todo } from "../../src/lib/lesson.ts";

export async function example() {
  const question = "ตั้งชื่อแมวหนึ่งชื่อ ตอบแค่ชื่อ";

  const steady = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 20, temperature: 0 });
  const varied = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 20, temperature: 1 });

  // ถามคำถามเดิมสองครั้ง: temperature 0 ควรได้ชื่อเดิมหรือใกล้เคียงกัน
  const steady1 = await steady.invoke(question);
  const steady2 = await steady.invoke(question);
  console.log("temperature 0 ครั้งที่ 1 →", steady1.content);
  console.log("temperature 0 ครั้งที่ 2 →", steady2.content);

  // ถามคำถามเดิมอีกสองครั้ง: temperature 1 มีโอกาสได้ชื่อใหม่มากกว่า
  const varied1 = await varied.invoke(question);
  const varied2 = await varied.invoke(question);
  console.log("temperature 1 ครั้งที่ 1 →", varied1.content);
  console.log("temperature 1 ครั้งที่ 2 →", varied2.content);
}

// ข้อ 1: เขียน makeModel(temperature) ให้คืนโมเดล ChatGroq ที่ใช้ระดับความสุ่มตามค่าที่รับมา
// แนวทาง: โมเดลและชื่อรุ่นเดียวกับตัวอย่าง ตั้ง maxTokens 100 และส่งค่าที่รับมาตรงๆ — ค่า 0 ต้องคงเป็น 0 ไม่ใช่ถูกแทนด้วยค่าเริ่มต้น
export function makeModel(temperature: number): ChatGroq {
  // 👉 เขียนโค้ดใต้บรรทัดนี้ (แล้วลบ return todo() ออก)
  return todo();
}
