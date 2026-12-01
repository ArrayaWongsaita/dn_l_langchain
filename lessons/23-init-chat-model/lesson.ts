// บทที่ 23: เลือกโมเดลจากชื่อ
// ฝึกสร้างโมเดลด้วย initChatModel จากชื่อแบบ "ค่าย:ชื่อโมเดล" แทนการ import คลาสของแต่ละค่าย
//
// ที่ผ่านมา เราเลือกค่ายด้วยการ import ChatGroq หรือ ChatOpenAI แล้วสร้าง object เอง
// initChatModel รับชื่อโมเดลเป็นข้อความ แล้วไปสร้างโมเดลของค่ายนั้นให้ในครั้งเดียว
// ชื่ออยู่ในรูปแบบ "ค่าย:ชื่อโมเดล" โดยค่ายคือคำที่อยู่หน้าระยะโคลอน
// ชื่อโมเดลจึงเป็นแค่ข้อมูลที่ส่งเข้ามา โค้ดที่เหลือไม่ต้องรู้ว่าเป็นค่ายไหน
// ตัวเลือกอื่น เช่น maxTokens ส่งเป็นพารามิเตอร์ตัวที่สองได้เหมือนเดิม
//
// วิธีรัน: pnpm lesson 23

import { initChatModel } from "langchain/chat_models/universal";

export async function example() {
  const model = await initChatModel("groq:qwen/qwen3.8-27b", { maxTokens: 100 });

  const answer = await model.invoke("ตอบคำเดียวว่า ok");
  console.log("คำตอบ →", answer.content);
}

// ข้อ 1: เขียน makeModel(id) ให้สร้างโมเดลจากชื่อที่รับเข้ามา และ askBy(id, question) ให้ถามโมเดลนั้นแล้วคืนเฉพาะข้อความ
// แนวทาง: ใช้ฟังก์ชันจากตัวอย่างกับ id ที่รับเข้ามา ไม่ใช่ชื่อตายตัว แล้วให้ askBy สร้างโมเดลด้วย makeModel และส่ง question เข้า invoke
export async function makeModel(id: string) {
  return await initChatModel(id, { maxTokens: 100 });
}

export async function askBy(id: string, question: string): Promise<string> {
  const model = await makeModel(id);
  const answer = await model.invoke(question);
  return answer.content as string;
}
