// บทที่ 15: สอนด้วยตัวอย่าง
// ฝึกวางตัวอย่างคำถาม–คำตอบคู่กันใน messages ให้โมเดลเห็นรูปแบบแล้วทำตาม
//
// บอกว่า "ตอบสั้นๆ" อย่างเดียว โมเดลอาจยังตอบยาวหรือเดารูปแบบเอง
// ถ้าใส่ตัวอย่าง 2–3 คู่ไว้ในบทสนทนา โมเดลจะเห็นว่าคำถามแบบไหนควรตอบแบบไหน
// ตัวอย่างหนึ่งคู่คือคำถามของคน (HumanMessage) ตามด้วยคำตอบของโมเดล (AIMessage)
// วิธีนี้เรียกว่า few-shot: สอนจากตัวอย่างแทนการอธิบายด้วยคำสั่ง
//
// วิธีรัน: pnpm lesson 15

import { AIMessage, HumanMessage, SystemMessage, type BaseMessage } from "@langchain/core/messages";
import { ChatGroq } from "@langchain/groq";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07) — สร้างครั้งเดียวแล้วใช้ได้ทุกที่
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 30 });

// ให้มาแล้ว: รูปร่างของตัวอย่างหนึ่งคู่ที่ใช้สอนโมเดล
export type Example = { input: string; output: string };

export async function example() {
  const review = "ซื้อมาแล้วผิดหวังมาก";

  // ไม่มีตัวอย่าง: โมเดลเดารูปแบบคำตอบเอง จึงอธิบายยาว
  const plain = await model.invoke([
    new SystemMessage("จัดหมวดความรู้สึกของรีวิว"),
    new HumanMessage(review),
  ]);
  console.log("ไม่มีตัวอย่าง →", plain.content);

  // มีตัวอย่าง 2 คู่: โมเดลเห็นว่ารีวิวแบบไหนคู่กับคำตอบอะไร แล้วตอบสั้นตามแบบ
  const messages: BaseMessage[] = [
    new SystemMessage("จัดหมวดความรู้สึกของรีวิว ตอบเป็นคำเดียว: positive หรือ negative"),
    new HumanMessage("สินค้าดีมาก ประทับใจ"),
    new AIMessage("positive"),
    new HumanMessage("ของเสีย ใช้ไม่ได้เลย"),
    new AIMessage("negative"),
    new HumanMessage(review),
  ];
  const withExamples = await model.invoke(messages);
  console.log("มีตัวอย่าง →", withExamples.content);
}

// ข้อ 1: เขียน buildFewShot(examples, input) ให้คืน messages ที่ยกตัวอย่างทุกคู่ใน examples ตามด้วยคำถาม input
// แนวทาง: ขึ้นต้นด้วย system หนึ่งข้อความ แล้วไล่ทีละคู่ (คำถามของคนก่อน คำตอบของโมเดลตามหลัง) ปิดท้ายด้วยคำถามจริง โดยไม่แก้ array ที่รับเข้ามา
export function buildFewShot(examples: Example[], input: string): BaseMessage[] {
  const messages: BaseMessage[] = [
    new SystemMessage("จัดหมวดความรู้สึกของรีวิว ตอบเป็นคำเดียว: positive หรือ negative"),
  ];
  for (const example of examples) {
    messages.push(new HumanMessage(example.input));
    messages.push(new AIMessage(example.output));
  }
  messages.push(new HumanMessage(input));
  return messages;
}
