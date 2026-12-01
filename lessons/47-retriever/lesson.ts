// บทที่ 47: retriever
// ฝึกห่อการค้นของ store ไว้เป็นชิ้นเดียวที่เรียกซ้ำได้ แล้วเอาผลค้นไปเป็นบริบทให้โมเดล
//
// ที่ผ่านมาเราเรียกเมธอดค้นของ store ตรงๆ ทุกครั้ง ตัว store คำถาม และจำนวนผลจึงต้องอยู่ครบทุกจุดที่เรียก
// retriever คือการห่อการค้นนั้นไว้: ห่อครั้งเดียวได้ของที่รับคำถามเป็นข้อความแล้วคืน Document[] เหมือน runnable ตัวอื่น
// การค้นจึงกลายเป็นชิ้นเดียวที่ส่งต่อได้ และเปลี่ยนวิธีค้นข้างในทีหลังได้โดยไม่ต้องแก้คนที่เรียก
//
// วิธีรัน: pnpm lesson 47

import { Document } from "@langchain/core/documents";
import type { VectorStoreRetriever } from "@langchain/core/vectorstores";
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
  await pool.query("drop table if exists ch47_example");
  const store = await createStore("ch47_example");
  await saveNotes(store, [
    { text: "ข้าวผัดกะเพราใส่ไข่ดาว", topic: "อาหาร" },
    { text: "ต้มยำกุ้งน้ำข้นรสจัด", topic: "อาหาร" },
    { text: "วันนี้อากาศร้อนมาก ฝนไม่ตก", topic: "อากาศ" },
    { text: "บอลไทยเมื่อคืนเสมอกัน 1-1", topic: "กีฬา" },
    { text: "รถไฟไปเชียงใหม่ใช้เวลาสิบชั่วโมง", topic: "เดินทาง" },
  ]);

  // ห่อการค้นครั้งเดียว: k ติดไปกับ retriever แล้ว เรียกกี่ครั้งก็ได้ผลไม่เกิน k อัน
  const retriever = store.asRetriever({ k: 2 });
  const query = "อากาศวันนี้";
  const docs = await retriever.invoke(query);
  console.log(`retriever k=2 ค้น "${query}" ได้ ${docs.length} เอกสาร:`);
  for (const doc of docs) console.log(`  ${doc.pageContent}`);

  await pool.query("drop table if exists ch47_example");
  await pool.end();
  await store.end();
}

// ข้อ 1: เขียน makeRetriever(store, k) ให้คืน retriever ที่ห่อ store ตัวนี้ไว้และขอผล k อันทุกครั้งที่ถูกเรียก แล้วเขียน contextFor(store, question, k) ให้ค้นด้วย retriever นั้นและคืน pageContent ของเอกสารที่ได้ทุกอันมาเรียงต่อกัน คั่นด้วยบรรทัดว่าง (\n\n) พร้อมเอาไปเป็น {context} ของแม่แบบในบทที่ 46 — ถ้าไม่ได้เอกสารเลยให้คืนข้อความว่าง
// แนวทาง: retriever สร้างจาก store ด้วยเมธอดที่ห่อ store ให้เป็น runnable โดยใส่จำนวนผลที่ต้องการตอนสร้าง ส่วน contextFor เรียก retriever ตัวนั้นด้วยคำถาม (ต้อง await) แล้วดึง pageContent ของทุกเอกสารมาเรียงต่อกัน
export function makeRetriever(store: PGVectorStore, k: number): VectorStoreRetriever<PGVectorStore> {
  return store.asRetriever({ k });
}

export async function contextFor(store: PGVectorStore, question: string, k: number): Promise<string> {
  const docs = await makeRetriever(store, k).invoke(question);
  return docs.map((doc) => doc.pageContent).join("\n\n");
}
