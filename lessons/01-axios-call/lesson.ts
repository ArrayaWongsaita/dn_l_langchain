// บทที่ 01: เรียกโมเดลด้วย HTTP ธรรมดา
// ฝึกใช้ axios.post และ header Authorization: Bearer …
//
// LLM ก็คือ HTTP API ตัวหนึ่ง: เราส่ง JSON ไปด้วย POST แล้วได้ JSON กลับมา
// key ไม่ได้อยู่ใน body แต่ไปกับ header ชื่อ Authorization ในรูป "Bearer <key>"
// ตัวอย่างด้านล่างยิงคำถามจริงไปที่ Groq แล้วพิมพ์ JSON ดิบทั้งก้อนให้ดู
// บทนี้ยังไม่ต้องอ่านคำตอบจาก JSON — บทถัดไปค่อยว่ากัน
//
// วิธีรัน: pnpm lesson 01

import axios from "axios";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "qwen/qwen3.8-27b";

export async function example() {
  const response = await axios.post(
    GROQ_URL,
    {
      model: MODEL,
      messages: [{ role: "user", content: "ทักทายสั้นๆ 1 ประโยค" }],
      max_tokens: 100,
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
    },
  );
  const data = response.data;
  console.log(JSON.stringify(data, null, 2));
}

// ข้อ 1: เขียน askGroq ให้รับคำถาม ส่งไปถาม Groq ด้วย axios แล้วคืน JSON ดิบที่ได้ (response.data)
// แนวทาง: ใช้ axios.post เหมือนตัวอย่าง แต่ให้ content มาจากพารามิเตอร์ question ไม่ใช่คำถามตายตัว
export async function askGroq(question: string) {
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
