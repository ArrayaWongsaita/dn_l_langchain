// บทที่ 09: คลาสของข้อความ
// ฝึกส่งข้อความด้วยคลาส SystemMessage และ HumanMessage
//
// บทที่แล้วเราเห็นว่าคำตอบที่ได้กลับมาเป็น object ชื่อ AIMessage ไม่ใช่ string
// ฝั่งที่เราส่งไปก็เป็น object เหมือนกัน — บทที่ 03 เราเขียน { role, content } เองด้วยมือ
// LangChain มีคลาสของข้อความแต่ละ role เตรียมไว้: คลาสสำหรับคำสั่งของระบบ และคลาสสำหรับคำพูดของคน
// สร้างด้วยคลาสเหล่านี้แล้วส่งเป็น array เข้า model.invoke() แทนการส่ง string เดี่ยว
//
// วิธีรัน: pnpm lesson 09

import { SystemMessage, HumanMessage, type BaseMessage } from "@langchain/core/messages";
import { ChatGroq } from "@langchain/groq";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07) — สร้างครั้งเดียวแล้วใช้ได้ทุกที่
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 100 });

export async function example() {
  // SystemMessage = role "system" ในบทที่ 03, HumanMessage = role "user"
  const response = await model.invoke([
    new SystemMessage("ตอบเป็นภาษาอังกฤษเท่านั้น"),
    new HumanMessage("ฟ้าสีอะไร"),
  ]);
  console.log("คำตอบ →", response.content);
}

// ข้อ 1: เขียน buildTranslateMessages(sentence) ให้คืนข้อความสองข้อความสำหรับบอทแปลประโยคเป็นภาษาอังกฤษ
// แนวทาง: งานเดียวกับ buildMessages ของบทที่ 03 แต่เปลี่ยนจาก object ธรรมดาเป็นคลาสของ LangChain — ข้อความแรกเป็นคำสั่งเรื่องการแปล ข้อความที่สองเป็นประโยคที่รับเข้ามา
export function buildTranslateMessages(sentence: string): BaseMessage[] {
  return [
    new SystemMessage("คุณเป็นนักแปล ตอบเป็นภาษาอังกฤษเท่านั้น และส่งกลับมาแค่คำแปลสั้นๆ"),
    new HumanMessage(sentence),
  ];
}
