// บทที่ 02: อ่านคำตอบจาก JSON
// ฝึกอ่านค่าที่ซ้อนอยู่ใน JSON ที่โมเดลตอบกลับมา
//
// JSON จากบทที่ 01 คือ object ก้อนใหญ่ ข้อความที่โมเดลตอบไม่ได้อยู่ชั้นบนสุด
// ข้อความนั้นซ้อนอยู่ลึกลงไปหลายชั้น ไม่ได้อยู่ระดับบนสุดให้หยิบได้เลย
// choices เป็น array เพราะ API อาจคืนคำตอบมาหลายอันให้เลือก เราเอาอันแรก (index 0)
// อ่านจึงต้องเดินตามเส้นทางทีละชั้น: property → index ของ array → property
//
// วิธีรัน: pnpm lesson 02

import axios from "axios";
import { todo } from "../../src/lib/lesson.ts";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "qwen/qwen3.8-27b";

// ให้มาแล้ว: ฟังก์ชันนี้คือคำตอบของบทที่ 01 — ส่งคำถามไปถาม Groq แล้วคืน JSON ดิบทั้งก้อน
export async function askGroqRaw(question: string) {
  const response = await axios.post(
    GROQ_URL,
    {
      model: MODEL,
      messages: [{ role: "user", content: question }],
      max_tokens: 100,
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
    },
  );
  return response.data;
}

export async function example() {
  const data = await askGroqRaw("ทักทายสั้นๆ 1 ประโยค");
  // เดินตามเส้นทางทีละชั้น: property → choices[index 0] → property แล้วพิมพ์ค่าที่ได้ออกมาดู
  console.log("data.model =", data.model);
  console.log("data.choices[0].finish_reason =", data.choices[0].finish_reason);
}

// ข้อ 1: เขียน getReply(data) ให้รับ JSON ดิบจากโมเดล แล้วคืนเฉพาะข้อความที่โมเดลตอบ
// แนวทาง: ข้อความอยู่ลึกกว่าตัวอย่างด้านบนอีกชั้น และ choices เก็บเป็น array
export function getReply(data: any): string {
  // 👉 เขียนโค้ดใต้บรรทัดนี้ (แล้วลบ return todo() ออก)
  return todo();
}
