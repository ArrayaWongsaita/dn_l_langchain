// บทที่ 13: จำกัดความยาวคำตอบ
// ฝึกตั้งเพดานความยาวของคำตอบด้วย maxTokens แล้วดูว่าโมเดลหยุดเพราะอะไร
//
// ทุกคำตอบกิน token: ยิ่งยาวยิ่งช้าและแพง
// maxTokens คือเพดานจำนวน token ที่โมเดลเขียนได้ในคำตอบเดียว
// ถ้าคำตอบยังไม่จบแต่ชนเพดาน คำตอบจะถูกตัดกลางประโยค ไม่ได้ย่อให้จบเอง
// response_metadata.finish_reason บอกว่าโมเดลหยุดเพราะอะไร
//
// วิธีรัน: pnpm lesson 13

import { AIMessage } from "@langchain/core/messages";
import { ChatGroq } from "@langchain/groq";
import { todo } from "../../src/lib/lesson.ts";

export async function example() {
  // เพดาน 20 token สั้นกว่าเรื่องแมวหนึ่งย่อหน้า: คำตอบจึงถูกตัดกลางประโยค
  const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 20 });
  const message = await model.invoke("เล่าเรื่องแมวยาวๆ");

  console.log("content →", message.content);
  console.log("finish_reason →", message.response_metadata.finish_reason);
}

// ข้อ 1: เขียน wasCut(message) ให้บอกว่าคำตอบนี้ถูกตัดเพราะชนเพดานความยาวหรือไม่
// แนวทาง: อ่าน finish_reason จาก response_metadata ของ AIMessage แล้วเทียบกับค่าที่หมายถึง "ตัดเพราะชนเพดาน" — ถ้าไม่มีข้อมูลนั้นให้ตอบ false
export function wasCut(message: AIMessage): boolean {
  // 👉 เขียนโค้ดใต้บรรทัดนี้ (แล้วลบ return todo() ออก)
  return todo();
}
