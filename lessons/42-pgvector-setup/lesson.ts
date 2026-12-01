// บทที่ 42: เตรียม Postgres ให้เก็บเวกเตอร์
// ฝึกสร้างตารางเก็บเวกเตอร์ใน Postgres ด้วย PGVectorStore.initialize
//
// Postgres เก็บเวกเตอร์ได้เพราะ extension ชื่อ vector (pgvector) — container ของคอร์สเปิดไว้ให้แล้ว
// PGVectorStore สร้างตารางให้ตอนที่เราเรียก initialize ถ้ายังไม่มีตารางชื่อนั้น
// ตารางที่ได้มีสี่คอลัมน์: id, คอลัมน์เวกเตอร์, คอลัมน์ข้อความ และ metadata ที่เป็น JSONB
// ชื่อตาราง ชื่อคอลัมน์ และขนาดของเวกเตอร์ มาจาก config ที่เราส่งเข้าไปตอน initialize
// บทนี้ยังไม่ใส่ข้อมูลลงตาราง — แค่ทำให้ตารางพร้อมรับเวกเตอร์
//
// วิธีรัน: pnpm lesson 42

import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { PGVectorStore } from "@langchain/pgvector";
import { Client } from "pg";

// ให้มาแล้ว: ที่อยู่ฐานข้อมูลของคอร์ส (container pgvector/pgvector:pg17 ที่เปิด extension vector ไว้)
export const connection = {
  connectionString: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5439/langchain",
};

// ให้มาแล้ว: ตัวสร้าง embeddings 768 มิติจากบทที่ 36
export function makeEmbeddings() {
  return new GoogleGenerativeAIEmbeddings({
    model: "gemini-embedding-001",
    apiKey: process.env.GOOGLE_API_KEY,
    outputDimensionality: 768,
  });
}

export async function example() {
  const tableName = "ch42_example";

  // config น้อยที่สุด: บอกแค่ที่ต่อฐานข้อมูลกับชื่อตาราง ที่เหลือเป็นค่าปริยายของ PGVectorStore
  const store = await PGVectorStore.initialize(makeEmbeddings(), {
    postgresConnectionOptions: connection,
    tableName,
  });

  const client = new Client(connection);
  await client.connect();
  try {
    const { rows } = await client.query(
      "SELECT column_name, udt_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position",
      [tableName],
    );
    console.log(`ตาราง ${tableName} ที่ initialize สร้างให้ มีคอลัมน์:`);
    for (const row of rows) console.log(`  ${row.column_name}  ${row.udt_name}`);
    console.log("คอลัมน์ embedding เป็นชนิด vector — ตัวอย่างนี้ยังไม่ได้กำหนดขนาดของเวกเตอร์");
  } finally {
    // ปิด vector store (คืน connection เข้า pool) แล้วลบตารางทิ้ง เพื่อให้รันตัวอย่างซ้ำได้ทุกครั้ง
    await store.end();
    await client.query(`DROP TABLE IF EXISTS public.${tableName}`);
    await client.end();
  }
}

// ข้อ 1: เขียน createStore(tableName) ให้คืน PGVectorStore ที่สร้างตารางชื่อ tableName พร้อมใช้ โดยคอลัมน์ id เป็น id ของแต่ละแถว, embedding เก็บเวกเตอร์ 768 ตัว, content เก็บข้อความ และ metadata เก็บ JSONB — ใช้ embeddings จาก makeEmbeddings() และต่อฐานข้อมูลด้วย connection ที่ให้มา
// แนวทาง: config ที่ส่งให้ initialize เก็บทุกอย่างไว้: ชื่อตารางมาจากพารามิเตอร์, columns ตั้งชื่อคอลัมน์ทั้งสี่, และขนาดเวกเตอร์ 768 บอกผ่าน dimensions ที่ initialize รับเพิ่มจาก PGVectorStoreArgs — รอให้ตารางเสร็จก่อนคืน vector store
export async function createStore(tableName: string): Promise<PGVectorStore> {
  return await PGVectorStore.initialize(makeEmbeddings(), {
    postgresConnectionOptions: connection,
    tableName,
    columns: {
      idColumnName: "id",
      vectorColumnName: "embedding",
      contentColumnName: "content",
      metadataColumnName: "metadata",
    },
    dimensions: 768,
  });
}
