// บทที่ 36: ข้อความเป็นตัวเลข
// ฝึกใช้ GoogleGenerativeAIEmbeddings แปลงข้อความเป็นเวกเตอร์ด้วย embedQuery
//
// โมเดลไม่ได้เก็บข้อความเป็นตัวอักษร แต่แทนความหมายด้วยรายการตัวเลขที่เรียกว่า embedding
// ข้อความแต่ละข้อความกลายเป็นเวกเตอร์ 768 ตัว
// ข้อความที่มีความหมายใกล้กันจะได้ตัวเลขที่ใกล้กัน
// บทนี้ใช้โมเดล gemini-embedding-001 ของ Google ผ่าน @langchain/google-genai
//
// วิธีรัน: pnpm lesson 36

import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { todo } from "../../src/lib/lesson.ts";

// ให้มาแล้ว: ตัวสร้าง embeddings ที่ขอเวกเตอร์ 768 มิติ (ปกติโมเดลนี้ให้ 3072)
export function makeEmbeddings() {
  return new GoogleGenerativeAIEmbeddings({
    model: "gemini-embedding-001",
    apiKey: process.env.GOOGLE_API_KEY,
    outputDimensionality: 768,
  });
}

export async function example() {
  const vector = await makeEmbeddings().embedQuery("แมวนั่งบนโซฟา");
  console.log("ความยาวเวกเตอร์:", vector.length);
  console.log("ตัวเลข 5 ตัวแรก:", vector.slice(0, 5).map((n) => Number(n.toFixed(4))));
}

// ข้อ 1: เขียน embedAll(texts) ให้คืนเวกเตอร์หนึ่งตัวต่อหนึ่งข้อความ โดยเรียก embedDocuments ครั้งเดียวกับทั้ง array
// แนวทาง: ใช้ makeEmbeddings() ที่ให้มา แล้วส่ง texts ทั้ง array ให้ embedDocuments ครั้งเดียว; ถ้า texts ว่างให้คืน [] ทันทีโดยไม่เรียก API
export async function embedAll(texts: string[]): Promise<number[][]> {
  // 👉 เขียนโค้ดใต้บรรทัดนี้ (แล้วลบ return todo() ออก)
  return todo();
}
