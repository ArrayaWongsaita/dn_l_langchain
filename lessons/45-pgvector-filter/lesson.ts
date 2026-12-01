// บทที่ 45: กรองด้วย metadata
// ฝึกจำกัดการค้นไว้ที่โน้ตที่ metadata ตรงกับหัวข้อที่ขอ
//
// โน้ตทุกอันในตารางมี metadata ติดไปด้วย (บทที่ 43 เก็บ topic ไว้)
// การค้นแบบบทที่ 44 เอาทุกแถวในตารางมาเทียบระยะทางแล้วคืน k แถวที่ใกล้ที่สุด ไม่สนว่าเป็นเรื่องอะไร
// ถ้าอยากได้เฉพาะเรื่องเดียว store กรองแถวให้ก่อนจัดอันดับได้ ผลจึงมีแต่แถวที่ metadata ตรงเงื่อนไข
// แม้แถวนั้นจะไม่ใช่แถวที่ใกล้คำถามที่สุด — เงื่อนไขแบบนี้มาจากข้อมูลที่เราเก็บไว้ ไม่ได้มาจากความหมายของข้อความ
//
// วิธีรัน: pnpm lesson 45

import { Document } from "@langchain/core/documents";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { PGVectorStore } from "@langchain/pgvector";
import { Pool } from "pg";
import { todo } from "../../src/lib/lesson.ts";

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
  await pool.query("drop table if exists ch45_example");
  const store = await createStore("ch45_example");
  await saveNotes(store, [
    { text: "ลาบหมูคำใหญ่", topic: "food" },
    { text: "ข้าวมันไก่ตอนเช้า", topic: "food" },
    { text: "ฝนตกตอนเย็น รถติดมาก", topic: "weather" },
    { text: "พรุ่งนี้ร้อนกว่าวันนี้", topic: "weather" },
    { text: "บอลไทยชนะ 2-1", topic: "sport" },
    { text: "นักวิ่งไทยได้เหรียญทอง", topic: "sport" },
  ]);

  const query = "วันนี้ควรกินอะไร";
  const show = (docs: { pageContent: string; metadata: Record<string, unknown> }[]) => docs.map((doc) => `[${String(doc.metadata.topic)}] ${doc.pageContent}`).join(" · ");

  console.log(`ค้น "${query}" k=3 ไม่กรอง →`, show(await store.similaritySearch(query, 3)));

  // คำถามเรื่องอาหาร แต่ขอเฉพาะโน้ตเรื่องอากาศ: ได้เท่าที่มีในหัวข้อนั้น ไม่มีการเติมเรื่องอื่นให้ครบ k
  const weather = await store.similaritySearch(query, 3, { topic: "weather" });
  console.log(`ค้นเดิม กรอง topic "weather" →`, show(weather));

  await pool.query("drop table if exists ch45_example");
  await pool.end();
  await store.end();
}

// ข้อ 1: เขียน searchInTopic(store, query, topic, k) ให้ค้นด้วยความหมายแล้วคืน pageContent ของโน้ต k อันที่ใกล้คำถามที่สุด เฉพาะโน้ตที่ metadata.topic เท่ากับ topic ที่ส่งเข้ามา โดยให้ store เป็นคนกรอง ห้ามกรองผลใน JavaScript ทีหลัง และถ้าไม่มีโน้ตในหัวข้อนั้นเลย ให้คืน array ว่าง
// แนวทาง: เมธอดค้นของ store รับเงื่อนไข metadata เป็น argument เพิ่มได้ ใส่ topic ที่รับเข้ามาเป็นค่าของ key ที่ใช้เก็บไว้ใน metadata แล้วส่ง query กับ k ต่อเข้าไปตามเดิม สุดท้ายแปลงเอกสารที่ได้เป็นข้อความด้วย pageContent
export async function searchInTopic(store: PGVectorStore, query: string, topic: string, k: number): Promise<string[]> {
  // 👉 เขียนโค้ดใต้บรรทัดนี้ (แล้วลบ return todo() ออก)
  return todo();
}
