// บทที่ 37: วัดความใกล้ของเวกเตอร์
// ฝึกเขียน cosine similarity เองจาก dot product และความยาวของเวกเตอร์
//
// เวกเตอร์จากบทที่ 36 มีทั้งทิศทางและความยาว
// dot product บอกว่าสองเวกเตอร์ไปทางเดียวกันแค่ไหน แต่ตัวเลขโตตามความยาวของทั้งคู่
// cosine similarity จึงเทียบเฉพาะทิศทาง แล้วให้ค่าอยู่ระหว่าง -1 ถึง 1
// ใกล้ 1 = ชี้ทางเดียวกัน (ความหมายใกล้กัน), ใกล้ -1 = ชี้คนละทาง, 0 = ไม่เกี่ยวกัน
//
// วิธีรัน: pnpm lesson 37

import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";

// ให้มาแล้ว: ตัวสร้าง embeddings 768 มิติจากบทที่ 36
export function makeEmbeddings() {
  return new GoogleGenerativeAIEmbeddings({
    model: "gemini-embedding-001",
    apiKey: process.env.GOOGLE_API_KEY,
    outputDimensionality: 768,
  });
}

// ให้มาแล้ว: dot product คือผลรวมของผลคูณทีละคู่
export function dot(a: number[], b: number[]): number {
  let total = 0;
  for (let i = 0; i < a.length; i++) {
    total += a[i] * b[i];
  }
  return total;
}

export async function example() {
  const sentences = ["แมวนอนบนโซฟา", "ลูกแมวหลับบนเก้าอี้", "ราคาน้ำมันขึ้นวันนี้"];
  const vectors = await makeEmbeddings().embedDocuments(sentences);

  const catAndKitten = dot(vectors[0], vectors[1]);
  const catAndFuel = dot(vectors[0], vectors[2]);
  console.log("dot(แมว, ลูกแมว) =", catAndKitten.toFixed(3));
  console.log("dot(แมว, ราคาน้ำมัน) =", catAndFuel.toFixed(3));
  console.log("ตัวเลขนี้บอกความใกล้ได้คร่าวๆ แต่ยังขึ้นกับความยาวของเวกเตอร์ด้วย");
}

// ข้อ 1: เขียน cosineSimilarity(a, b) ให้คืนค่าความใกล้แบบ cosine ระหว่าง -1 ถึง 1: เอา dot(a, b) หารด้วยผลคูณของความยาวทั้งสอง (ความยาวของ v คือรากที่สองของ dot(v, v)); ถ้าเวกเตอร์ใดยาวศูนย์ให้คืน 0 และถ้าความยาวไม่เท่ากันให้โยน Error("ความยาวเวกเตอร์ไม่เท่ากัน")
// แนวทาง: หาความยาวของแต่ละเวกเตอร์จาก dot(v, v), ตรวจว่าไม่มีเวกเตอร์ยาวศูนย์ก่อนหาร, และตรวจความยาวเท่ากันตั้งแต่ต้น
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error("ความยาวเวกเตอร์ไม่เท่ากัน");
  }
  const lengthA = Math.sqrt(dot(a, a));
  const lengthB = Math.sqrt(dot(b, b));
  if (lengthA === 0 || lengthB === 0) return 0;
  return dot(a, b) / (lengthA * lengthB);
}
