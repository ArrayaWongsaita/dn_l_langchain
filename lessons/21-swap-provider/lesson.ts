// บทที่ 21: สลับผู้ให้บริการใน LangChain
// ฝึกสร้างโมเดลของ TokenMe ด้วย ChatOpenAI แล้วใช้แทน Groq ในโค้ดเดิม
//
// LangChain แยก "ผู้ให้บริการ" ออกจากโค้ดที่เรียกใช้: โมเดลทุกตัวมีเมธอด invoke เหมือนกัน
// เราจึงเปลี่ยนค่ายได้ด้วยการสร้างโมเดลอีกตัวเป็น object ใหม่ แล้วส่งให้โค้ดเดิมแทนตัวเก่า
// TokenMe พูดภาษาเดียวกับ OpenAI — ChatOpenAI จึงใช้ได้ ถ้าเปลี่ยนปลายทางให้ชี้ไปที่ TokenMe
// ChatOpenAI เติม /chat/completions ให้เอง: เราบอกแค่ฐานของ URL ไม่ใช่ path เต็ม
// invoke, .content และ chain ที่ต่อไว้ไม่ต้องแก้เลย
//
// TokenMe วางตัวอย่างการเรียกไว้แบบนี้ — อ่านแล้วเทียบกับตัวเลือกของ ChatOpenAI:
//   curl https://api.tokenme.limited/api/v1/chat/completions \
//     -H "Authorization: Bearer $TOKENME_API_KEY" \
//     -H "Content-Type: application/json" \
//     -d '{"model":"deepseek-ai/deepseek-v4.1-flash-1017","messages":[{"role":"user","content":"Hello"}]}'
//
// โมเดลนี้เป็น reasoning model: ตั้ง maxTokens อย่างน้อย 500 ไม่งั้นมันจะคิดจนหมดโควตาแล้วได้ content ว่าง
//
// วิธีรัน: pnpm lesson 21

import type { AIMessage } from "@langchain/core/messages";
import { ChatGroq } from "@langchain/groq";
import { ChatOpenAI } from "@langchain/openai";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07) — สร้างครั้งเดียวแล้วใช้ได้ทุกที่
export const groqModel = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 100 });

// ให้มาแล้ว: เรียกโมเดลหนึ่งครั้งแล้วคืนเฉพาะข้อความ (บทที่ 08)
// รับโมเดลอะไรก็ได้ที่มี invoke — โค้ดที่เหลือจึงไม่ต้องรู้ว่าเป็นค่ายไหน
export async function textOf(
  model: { invoke: (question: string) => Promise<AIMessage> },
  question: string,
): Promise<string> {
  return (await model.invoke(question)).content as string;
}

export async function example() {
  // เปลี่ยนค่ายไม่ต้องแก้ textOf: แค่ส่งโมเดลอีกตัวเข้ามาแทน
  const answer = await textOf(groqModel, "แนะนำตัวใน 1 ประโยค");
  console.log("Groq →", answer);
}

// ข้อ 1: เขียน makeTokenmeModel() ให้คืนโมเดลของ TokenMe ที่ใช้กับ textOf ด้านบนได้
// แนวทาง: สร้าง ChatOpenAI ด้วยชื่อโมเดลและ key จาก curl ด้านบน แล้วบอกปลายทางผ่านตัวเลือก configuration (อ่านชื่อตัวเลือกให้ตรง) พร้อม maxTokens 500
export function makeTokenmeModel(): ChatOpenAI {
  return new ChatOpenAI({
    model: "deepseek-ai/deepseek-v4.1-flash-1017",
    apiKey: process.env.TOKENME_API_KEY,
    configuration: { baseURL: "https://api.tokenme.limited/api/v1" },
    maxTokens: 500,
  });
}
