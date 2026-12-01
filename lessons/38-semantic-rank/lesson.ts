// บทที่ 38: ค้นด้วยความหมาย
// ฝึกค้นเอกสารด้วย embedding: แปลงเอกสารทั้งชุดเป็นเวกเตอร์ครั้งเดียว แล้วจัดอันดับด้วย cosine similarity
//
// ในหน่วยความจำ เอกสารแต่ละข้อความถูกแปลงเป็นเวกเตอร์เก็บไว้ล่วงหน้า
// เมื่อมีคำถามใหม่ เราแปลงคำถามเป็นเวกเตอร์แล้วเทียบกับเอกสารทุกตัว
// เอกสารที่คะแนน cosine สูงกว่า มีความหมายใกล้คำถามมากกว่า
// งานของบทนี้คือเลือกเฉพาะเอกสารที่ใกล้ที่สุดจำนวนหนึ่ง ไม่ใช่ส่งทั้งหมดให้โมเดล
//
// วิธีรัน: pnpm lesson 38

import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";

// ให้มาแล้ว: ตัวสร้าง embeddings 768 มิติจากบทที่ 36
export function makeEmbeddings() {
  return new GoogleGenerativeAIEmbeddings({
    model: "gemini-embedding-001",
    apiKey: process.env.GOOGLE_API_KEY,
    outputDimensionality: 768,
  });
}

// ให้มาแล้ว: cosine similarity จากบทที่ 37 — 1 คือทางเดียวกัน, 0 คือไม่เกี่ยวกัน
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error("ความยาวเวกเตอร์ไม่เท่ากัน");
  }
  let dot = 0;
  let lengthA = 0;
  let lengthB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    lengthA += a[i] * a[i];
    lengthB += b[i] * b[i];
  }
  if (lengthA === 0 || lengthB === 0) return 0;
  return dot / (Math.sqrt(lengthA) * Math.sqrt(lengthB));
}

export type Doc = { id: string; text: string; vector: number[] };

// ให้มาแล้ว: embed ข้อความทั้งชุดในคำขอเดียว แล้วคืน Doc พร้อม id d0, d1, ...
export async function embedDocs(texts: string[]): Promise<Doc[]> {
  const vectors = await makeEmbeddings().embedDocuments(texts);
  return vectors.map((vector, index) => ({ id: `d${index}`, text: texts[index], vector }));
}

export async function example() {
  const notes = [
    "วิธีทำไข่เจียวให้ฟู กรอบนอกนุ่มใน",
    "พยากรณ์อากาศพรุ่งนี้ ฝนตกตอนบ่าย",
    "ผลบอลเมื่อคืน ทีมเจ้าบ้านชนะ 2-1",
    "วิธีทำต้มยำกุ้งรสเปรี้ยวเผ็ด",
    "ตั้งค่า Wi-Fi ที่บ้านไม่ให้หลุดบ่อย",
  ];
  const docs = await embedDocs(notes);
  const queryVector = await makeEmbeddings().embedQuery("วิธีทำไข่เจียว");

  const ranked = docs
    .map((doc) => ({ doc, score: cosineSimilarity(queryVector, doc.vector) }))
    .sort((a, b) => b.score - a.score);

  console.log("คำถาม: วิธีทำไข่เจียว");
  for (const row of ranked) {
    console.log(`${row.score.toFixed(3)}  ${row.doc.id}  ${row.doc.text}`);
  }
}

// ข้อ 1: เขียน topK(queryVector, docs, k) ให้คืน k เอกสารที่ใกล้ queryVector ที่สุด เรียงจากคะแนนมากไปน้อย แต่ละรายการมี id กับ score; ถ้า k มากกว่าจำนวนเอกสารให้คืนทั้งหมด, k = 0 ให้คืน [], และห้ามแก้ docs ที่รับเข้ามา
// แนวทาง: ให้คะแนนทุกเอกสารด้วย cosineSimilarity, สร้างรายการใหม่แล้วเรียงจากมากไปน้อย, ตัดเหลือ k รายการ; ระวังว่า sort เรียง array ตัวมันเอง
export function topK(queryVector: number[], docs: Doc[], k: number): { id: string; score: number }[] {
  if (k <= 0) return [];
  const scored = docs.map((doc) => ({ id: doc.id, score: cosineSimilarity(queryVector, doc.vector) }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k);
}
