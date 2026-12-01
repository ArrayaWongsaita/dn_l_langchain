// บทที่ 43: เก็บเวกเตอร์ใน Postgres
// ฝึกเก็บ Document ลงตาราง pgvector ด้วย addDocuments
//
// ตารางที่เตรียมไว้ในบทที่ 42 ยังว่างอยู่ ยังไม่มีข้อมูลให้ค้น
// การเก็บเอกสารลงตารางคือสองขั้นพร้อมกัน: แปลงข้อความเป็นเวกเตอร์ แล้ว insert แถวที่มีทั้งเวกเตอร์ ข้อความ และ metadata
// store ทำสองขั้นนี้ให้ในคำสั่งเดียว และรับเอกสารได้หลายอันต่อครั้ง
// สิ่งที่ store เก็บได้คือ Document ซึ่งมี pageContent เป็นข้อความและ metadata เป็นข้อมูลประกอบ
//
// วิธีรัน: pnpm lesson 43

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

// ให้มาแล้ว: คำตอบของบทที่ 42 — เปิด store บนตารางที่ระบุ คอลัมน์ชื่อ id / embedding / content / metadata
export async function createStore(tableName: string): Promise<PGVectorStore> {
  return PGVectorStore.initialize(makeEmbeddings(), {
    postgresConnectionOptions: connection,
    tableName,
    dimensions: 768,
    columns: {
      idColumnName: "id",
      vectorColumnName: "embedding",
      contentColumnName: "content",
      metadataColumnName: "metadata",
    },
    distanceStrategy: "cosine",
  });
}

export async function example() {
  const pool = new Pool(connection);
  await pool.query("drop table if exists ch43_example");

  const store = await createStore("ch43_example");

  // สองเอกสาร = คำขอ embedding หนึ่งครั้ง + แถวใหม่สองแถวในตาราง
  await store.addDocuments([
    new Document({ pageContent: "ลาป่วยได้ปีละ 30 วัน", metadata: { topic: "วันลา" } }),
    new Document({ pageContent: "เบิกค่าเดินทางได้เดือนละ 2,000 บาท", metadata: { topic: "เบิกจ่าย" } }),
  ]);

  const counted = await pool.query("select count(*)::int as total from ch43_example");
  console.log("แถวในตาราง:", counted.rows[0].total);

  const first = await pool.query("select content, metadata from ch43_example order by content limit 1");
  console.log("แถวแรก:", first.rows[0].content, "|", first.rows[0].metadata);

  await pool.query("drop table if exists ch43_example");
  await pool.end();
  await store.end();
}

// ข้อ 1: เขียน saveNotes(store, notes) ให้เก็บโน้ตทุกอันลง store แล้วคืนจำนวนที่เก็บได้ โดยแต่ละโน้ตกลายเป็น Document หนึ่งอันที่ pageContent เป็น note.text และ metadata เป็น { topic: note.topic } โดยทั้งชุดถูกส่งให้ store ครั้งเดียว และถ้า notes ว่างให้คืน 0 โดยไม่แตะ store
// แนวทาง: แปลงโน้ตทุกอันเป็น Document ให้ครบก่อน (ใช้ค่าที่รับเข้ามา ห้ามเขียนข้อความตายตัว) แล้วส่งทั้ง array ให้ store ครั้งเดียว จากนั้นคืนจำนวนเอกสารที่ส่งไป ไม่ใช่ค่าคงที่
export async function saveNotes(store: PGVectorStore, notes: { text: string; topic: string }[]): Promise<number> {
  if (notes.length === 0) return 0;
  const docs = notes.map((note) => new Document({ pageContent: note.text, metadata: { topic: note.topic } }));
  await store.addDocuments(docs);
  return docs.length;
}
