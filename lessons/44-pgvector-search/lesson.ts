// บทที่ 44: ค้นเอกสารด้วยความหมาย
// ฝึกค้นหาเอกสารในตาราง pgvector จากความหมายของข้อความ ไม่ใช่คำที่พิมพ์ตรงกัน
//
// บทที่ 43 เก็บเวกเตอร์ของทุกแถวลงตารางแล้ว บทนี้จึงมีของให้ค้น
// ตอนค้น store ฝังคำถามให้เป็นเวกเตอร์เหมือนตอนเก็บ แล้วให้ Postgres หาแถวที่เวกเตอร์ใกล้ที่สุด k แถว
// ผลที่ได้เป็นคู่ของ Document กับคะแนน: เอกสารที่ใกล้ที่สุดมาก่อน คะแนนมาจาก distanceStrategy ที่ตั้งไว้ (บทนี้ใช้ cosine) จึงเป็น "ระยะทาง" — ตัวเลขน้อย = ใกล้กว่า
// k คือจำนวนผลมากที่สุดที่ขอ ไม่ใช่จำนวนที่รับประกัน
//
// วิธีรัน: pnpm lesson 44

import { Document } from "@langchain/core/documents";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { PGVectorStore } from "@langchain/pgvector";
import { Pool } from "pg";

// ให้มาแล้ว: ตัวสร้าง embeddings 768 มิติจากบทที่ 36
export function makeEmbeddings() {
  return new GoogleGenerativeAIEmbeddings({
    model: "gemini-embedding-001",
    apiKey: process.env.GOOGLE_API_KEY,
    outputDimensionality: 768,
  });
}

// ให้มาแล้ว: ที่อยู่ฐานข้อมูล Postgres ของคอร์ส (container นี้มี extension vector แล้ว)
export const connection = {
  connectionString: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5439/langchain",
};

// ให้มาแล้ว: คำตอบของบทที่ 42 — เปิด store บนตารางที่ระบุ คอลัมน์ id / embedding / content / metadata
export async function createStore(tableName: string): Promise<PGVectorStore> {
  return PGVectorStore.initialize(makeEmbeddings(), {
    postgresConnectionOptions: connection,
    tableName,
    dimensions: 768,
    columns: { idColumnName: "id", vectorColumnName: "embedding", contentColumnName: "content", metadataColumnName: "metadata" },
    distanceStrategy: "cosine",
  });
}

// ให้มาแล้ว: คำตอบของบทที่ 43 — เก็บโน้ตทุกอันเป็น Document ที่มี metadata.topic ลง store
export async function saveNotes(store: PGVectorStore, notes: { text: string; topic: string }[]): Promise<number> {
  if (notes.length === 0) return 0;
  const docs = notes.map((note) => new Document({ pageContent: note.text, metadata: { topic: note.topic } }));
  await store.addDocuments(docs);
  return docs.length;
}

export async function example() {
  const pool = new Pool(connection);
  await pool.query("drop table if exists ch44_example");
  const store = await createStore("ch44_example");
  await saveNotes(store, [
    { text: "ข้าวผัดกะเพราใส่ไข่ดาว", topic: "อาหาร" },
    { text: "ต้มยำกุ้งน้ำข้นรสจัด", topic: "อาหาร" },
    { text: "วันนี้อากาศร้อนมาก ฝนไม่ตก", topic: "อากาศ" },
    { text: "บอลไทยเมื่อคืนเสมอกัน 1-1", topic: "กีฬา" },
    { text: "รถไฟไปเชียงใหม่ใช้เวลาสิบชั่วโมง", topic: "เดินทาง" },
  ]);

  const query = "อากาศวันนี้";
  const results = await store.similaritySearchWithScore(query, 2);
  console.log(`ค้น "${query}" k=2 ได้ ${results.length} ผล (ระยะทางน้อย = ใกล้กว่า):`);
  for (const [doc, score] of results) console.log(`  ${score.toFixed(4)}  ${doc.pageContent}`);

  await pool.query("drop table if exists ch44_example");
  await pool.end();
  await store.end();
}

// ข้อ 1: เขียน findRelated(store, query, k) ให้ค้นด้วยความหมายแล้วคืนผลเป็น array ของ { text, score } เรียงจากผลที่ใกล้ที่สุดไปไกลที่สุด โดย text คือ pageContent ของเอกสาร และ score คือคะแนนที่ store คืนมา และถ้า k <= 0 ให้คืน array ว่างโดยไม่เรียก store เลย
// แนวทาง: ใช้เมธอดค้นของ store ที่ให้ทั้งเอกสารและคะแนนมาพร้อมกัน ส่ง query กับ k ต่อเข้าไปตรงๆ แล้วแปลงแต่ละคู่ให้เป็น object สอง property ตามชื่อที่กำหนด โดยคงลำดับที่ store คืนมาไว้
export async function findRelated(store: PGVectorStore, query: string, k: number): Promise<{ text: string; score: number }[]> {
  if (k <= 0) return [];
  const results = await store.similaritySearchWithScore(query, k);
  return results.map(([doc, score]) => ({ text: doc.pageContent, score }));
}
