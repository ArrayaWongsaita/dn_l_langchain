// บทที่ 16: แปลงคำตอบเป็นข้อความ
// ฝึกแปลง AIMessage ให้เป็น string ด้วย StringOutputParser
//
// โมเดลตอบกลับมาเป็น AIMessage ซึ่งเป็น object ที่ห่อข้อความไว้
// หลายครั้งเราไม่ได้ต้องการทั้ง object แต่ต้องการแค่ข้อความข้างในไปใช้ต่อ
// output parser คือตัวแปลงผลของโมเดลให้เป็นสิ่งที่เราต้องการ
// StringOutputParser แปลง AIMessage เป็น string ธรรมดา
//
// วิธีรัน: pnpm lesson 16

import { StringOutputParser } from "@langchain/core/output_parsers";
import { ChatGroq } from "@langchain/groq";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07) — สร้างครั้งเดียวแล้วใช้ได้ทุกที่
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 100 });

export async function example() {
  const message = await model.invoke("ตอบคำเดียวว่า hi");
  console.log("typeof ก่อนแปลง →", typeof message);

  const text = await new StringOutputParser().invoke(message);
  console.log("typeof หลังแปลง →", typeof text);
  console.log("ข้อความ →", text);
}

// ข้อ 1: เขียน ask(question) ให้ถามโมเดลด้วยคำถามที่ส่งเข้ามา แล้วคืนเฉพาะข้อความตอบกลับเป็น string ด้วย StringOutputParser
// แนวทาง: ผลของ model.invoke ยังเป็น AIMessage — ส่งผลนั้นให้ตัวแปลงของบทนี้ แล้วคืนข้อความที่ได้ (อย่าลืม await)
export async function ask(question: string): Promise<string> {
  const message = await model.invoke(question);
  const parser = new StringOutputParser();
  return parser.invoke(message);
}
