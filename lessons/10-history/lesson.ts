// บทที่ 10: โมเดลไม่จำอะไรเลย
// ฝึกเก็บประวัติบทสนทนาเองแล้วส่งทั้งชุดไปทุกครั้ง
//
// ทุกครั้งที่เรียก model.invoke() โมเดลเริ่มจากศูนย์ มันจำรอบก่อนหน้าไม่ได้เลย
// บทสนทนาคือ array ของข้อความที่เราเก็บไว้เอง — คำถามของคนกับคำตอบของโมเดลเรียงกันตามลำดับ
// จะคุยต่อเนื่องได้ ต้องส่ง array ทั้งชุดไปทุกครั้ง ไม่ใช่ส่งแค่คำถามใหม่
// ตัวอย่างข้างล่างเทียบให้เห็น: ถามชื่ออีกครั้งโดยไม่ส่งประวัติ กับการส่งประวัติทั้งชุด
//
// วิธีรัน: pnpm lesson 10

import { AIMessage, HumanMessage, type BaseMessage } from "@langchain/core/messages";
import { ChatGroq } from "@langchain/groq";
import { todo } from "../../src/lib/lesson.ts";

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07) — สร้างครั้งเดียวแล้วใช้ได้ทุกที่
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 100 });

export async function example() {
  // รอบแรก: บอกชื่อของตัวเอง
  const first = await model.invoke([new HumanMessage("ฉันชื่อมะลิ จำไว้นะ")]);
  console.log("รอบแรก →", first.content);

  // ถามใหม่โดยไม่ส่งประวัติ: โมเดลไม่เห็นรอบแรก จึงไม่รู้ว่าเราชื่ออะไร
  const noHistory = await model.invoke([new HumanMessage("ฉันชื่ออะไร")]);
  console.log("ถามใหม่ (ไม่ส่งประวัติ) →", noHistory.content);

  // ถามใหม่โดยส่งประวัติทั้งชุด: คำถามเดิม + คำตอบเดิมของโมเดล + คำถามใหม่
  const withHistory = await model.invoke([
    new HumanMessage("ฉันชื่อมะลิ จำไว้นะ"),
    new AIMessage(first.content),
    new HumanMessage("ฉันชื่ออะไร"),
  ]);
  console.log("ถามใหม่ (ส่งประวัติ) →", withHistory.content);
}

// ข้อ 1: เขียน addTurn(history, question, reply) ให้คืนประวัติชุดใหม่ที่ต่อท้ายด้วยคำถามของคนและคำตอบของโมเดล โดยที่ array เดิมยังเหมือนเดิม
// แนวทาง: เริ่มจากของเดิมที่มีอยู่แล้วเติมข้อความสองข้อความด้วยคลาสของ LangChain (ดูตัวอย่างว่าของคนกับของโมเดลใช้คลาสอะไร) โดยไม่แตะ array ที่รับเข้ามา
export function addTurn(history: BaseMessage[], question: string, reply: string): BaseMessage[] {
  // 👉 เขียนโค้ดใต้บรรทัดนี้ (แล้วลบ return todo() ออก)
  return todo();
}
