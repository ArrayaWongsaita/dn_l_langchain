// บทที่ 03: role ใน JSON ที่ส่งไป
// ฝึกส่ง messages ที่มี role ต่างกัน: system กับ user
//
// บทสนทนากับโมเดลส่งเป็นรายการของข้อความ (messages) ไม่ใช่ข้อความก้อนเดียว
// แต่ละข้อความมี role บอกว่าใครพูด และ content คือข้อความนั้น
// role "system" คือคำสั่งที่กำหนดว่าโมเดลควรทำตัวอย่างไร
// role "user" คือสิ่งที่คนพูดกับโมเดล; ถ้าไม่มี system โมเดลจะใช้พฤติกรรมปกติของมัน
// ลำดับสำคัญ: system มาก่อน user
//
// วิธีรัน: pnpm lesson 03

import axios from "axios";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "qwen/qwen3.8-27b";

// ให้มาแล้ว: ฟังก์ชันนี้คือคำตอบของบทที่ 02 — ส่ง messages ไปถาม Groq แล้วคืนเฉพาะข้อความที่โมเดลตอบ
export async function askGroq(messages: { role: string; content: string }[]): Promise<string> {
  const response = await axios.post(
    GROQ_URL,
    {
      model: MODEL,
      messages,
      max_tokens: 100,
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
    },
  );
  return response.data.choices[0].message.content;
}

export async function example() {
  const question = "ตอบสั้นๆ: ฟ้าสีอะไร";

  // ไม่มี system: โมเดลตอบตามพฤติกรรมปกติของมัน
  const plain = await askGroq([{ role: "user", content: question }]);
  console.log("ไม่มี system →", plain);

  // มี system: บอกให้โมเดลตอบเป็นโจรสลัดสั้นๆ ประโยคเดียว
  const pirate = await askGroq([
    { role: "system", content: "คุณคือโจรสลัด ตอบเป็นภาษาไทยสั้นๆ ประโยคเดียว" },
    { role: "user", content: question },
  ]);
  console.log("มี system →", pirate);
}

// ข้อ 1: เขียน buildMessages(sentence) ให้คืน messages ที่ทำให้โมเดลแปลประโยคเป็นภาษาอังกฤษ
// แนวทาง: ทำแบบเดียวกับตัวอย่างข้างบน แต่คำสั่งเป็นเรื่องการแปล และประโยคของผู้ใช้มาจากพารามิเตอร์ sentence
export function buildMessages(sentence: string): { role: string; content: string }[] {
  return [
    {
      role: "system",
      content: "คุณเป็นนักแปล ตอบเป็นภาษาอังกฤษเท่านั้น และส่งกลับมาแค่คำแปลสั้นๆ",
    },
    { role: "user", content: sentence },
  ];
}
