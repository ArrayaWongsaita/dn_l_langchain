// บทที่ 04: เมื่อเรียกไม่สำเร็จ
// ฝึกดัก error ของ axios ด้วย try/catch และอ่าน status จาก error.response
//
// axios ไม่ได้บอกว่า "ไม่สำเร็จ" ด้วยค่าที่คืนมา แต่มันโยน error ออกมาทันทีที่ได้ HTTP ที่ไม่ใช่ 2xx
// error ที่ถูกโยนเป็น AxiosError และเก็บคำตอบของเซิร์ฟเวอร์ไว้ที่ error.response
// ถ้าไม่ได้คำตอบเลย (เช่น network ล่ม) error.response จะเป็น undefined
// งานของเราคือครอบด้วย try/catch แล้วแยกให้ได้ว่าสำเร็จหรือไม่ ก่อนจะใช้ค่าที่ได้
//
// วิธีรัน: pnpm lesson 04

import axios from "axios";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "qwen/qwen3.8-27b";

// ให้มาแล้ว: ผลของการถามหนึ่งครั้ง — สำเร็จมีข้อความ ไม่สำเร็จมี status ของ HTTP
export type AskResult = { ok: true; text: string } | { ok: false; status: number };

// ให้มาแล้ว: คำตอบของบทที่ 02 เวอร์ชันรับ key เข้ามา — ไม่ดัก error จึง throw เมื่อเซิร์ฟเวอร์ตอบไม่สำเร็จ
export async function callGroq(apiKey: string, question: string): Promise<string> {
  const response = await axios.post(
    GROQ_URL,
    {
      model: MODEL,
      messages: [{ role: "user", content: question }],
      max_tokens: 100,
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    },
  );
  return response.data.choices[0].message.content;
}

export async function example() {
  // key นี้ผิดตั้งใจ: เซิร์ฟเวอร์จะตอบ 401 และ axios จะโยน error ออกมา
  try {
    await callGroq("gsk_wrong_key", "ทักทายสั้นๆ");
  } catch (error) {
    const status = (error as { response?: { status?: number } }).response?.status;
    console.log("key ผิด (ตั้งใจ) → status:", status);
  }

  // key จริงจาก .env: ครั้งนี้สำเร็จ ได้ข้อความกลับมาตรงๆ
  const text = await callGroq(process.env.GROQ_API_KEY ?? "", "ทักทายสั้นๆ");
  console.log("key ถูก → ข้อความ:", text);
}

// ข้อ 1: เขียน safeAsk(run) ให้เรียก run() แล้วคืน AskResult
// สำเร็จให้คืนข้อความที่ได้ ไม่สำเร็จให้คืน status ของ HTTP (ถ้า error ไม่มี response ให้ใช้ 0) และ error ต้องไม่หลุดออกไป
// แนวทาง: ผลลัพธ์ต้องไม่ throw ออกไป และ response อาจไม่มี
export async function safeAsk(run: () => Promise<string>): Promise<AskResult> {
  try {
    const text = await run();
    return { ok: true, text };
  } catch (error) {
    const status = (error as { response?: { status?: number } }).response?.status ?? 0;
    return { ok: false, status };
  }
}
