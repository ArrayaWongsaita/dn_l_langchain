// บทที่ 14: แม่แบบคำสั่ง
// ฝึกสร้างแม่แบบข้อความด้วย ChatPromptTemplate แล้วเติมค่าลงช่องว่างตอนเรียกใช้
//
// ก่อนหน้านี้เราสร้างข้อความเองทีละข้อความ และต้องพิมพ์คำสั่งเดิมซ้ำทุกครั้งที่ถาม
// แต่คำสั่งมักเหมือนเดิม มีเพียงไม่กี่ค่าที่เปลี่ยนไปในแต่ละครั้ง
// แม่แบบเก็บคำสั่งที่คงที่ไว้ พร้อมช่อง {ตัวแปร} ที่ยังว่างอยู่
// ตอนเรียกใช้ เราส่งค่าลงในช่องเหล่านั้น แล้วได้ข้อความชุดใหม่ที่พร้อมส่งให้โมเดล
//
// วิธีรัน: pnpm lesson 14

import { ChatPromptTemplate } from "@langchain/core/prompts";
import { ChatGroq } from "@langchain/groq";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07) — สร้างครั้งเดียวแล้วใช้ได้ทุกที่
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 100 });

export async function example() {
  // แม่แบบสองข้อความ: ช่อง {subject} กับ {question} ยังว่างจนกว่าเราจะเติมค่า
  const prompt = ChatPromptTemplate.fromMessages([
    ["system", "คุณเป็นครูสอน {subject} ตอบสั้นๆ"],
    ["human", "{question}"],
  ]);

  const messages = await prompt.formatMessages({
    subject: "ดาราศาสตร์",
    question: "ดาวอังคารสีอะไร",
  });
  for (const message of messages) {
    console.log(message.constructor.name, "→", message.content);
  }

  // prompt.invoke(...) ให้ผลเป็น ChatPromptValue ที่ห่อข้อความชุดเดียวกัน (ดูด้วย .toChatMessages())
  const response = await model.invoke(messages);
  console.log("คำตอบ →", response.content);
}

// ข้อ 1: เขียน makeTranslatePrompt() ให้คืนแม่แบบคำสั่ง 2 ข้อความของบอทแปลภาษา: system บอกให้แปลเป็นภาษาใน {language} และ human คือ {text}
// แนวทาง: สร้างแม่แบบด้วย fromMessages แบบเดียวกับตัวอย่าง แต่คำสั่งเปลี่ยนเป็นเรื่องการแปล และตั้งชื่อช่องทั้งสองให้ตรงกับค่าที่จะถูกส่งเข้ามา
export function makeTranslatePrompt(): ChatPromptTemplate {
  return ChatPromptTemplate.fromMessages([
    ["system", "คุณเป็นนักแปล ตอบเป็นภาษา{language}เท่านั้น และส่งกลับมาแค่คำแปลสั้นๆ"],
    ["human", "{text}"],
  ]);
}
