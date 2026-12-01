// บทที่ 49: บอกแหล่งที่มาของคำตอบ
// ฝึกพา metadata.source ของเอกสารที่ค้นได้ออกไปพร้อมคำตอบ
//
// คำตอบที่อ้างจากเอกสารของเรายังไม่พอให้เชื่อ: ผู้อ่านต้องเปิดเอกสารต้นทางดูเองได้
// ทุก Document ที่เก็บใน store มี metadata ติดมาด้วย และ metadata.source เก็บชื่อไฟล์ที่ข้อความนั้นมาจาก
// บทนี้จึงไม่ทิ้งผลค้นหลังตอบ แต่พามันออกไปด้วย: คืนคำตอบคู่กับรายชื่อแหล่งที่มา
//
// วิธีรัน: pnpm lesson 49

import { Document } from "@langchain/core/documents";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import type { BaseRetriever } from "@langchain/core/retrievers";
import { ChatGroq } from "@langchain/groq";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { PGVectorStore } from "@langchain/pgvector";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Pool } from "pg";

// ให้มาแล้ว: embeddings 768 มิติ (บทที่ 36) และที่อยู่ฐานข้อมูล Postgres ของคอร์ส (บทที่ 42)
export function makeEmbeddings() {
  return new GoogleGenerativeAIEmbeddings({ model: "gemini-embedding-001", apiKey: process.env.GOOGLE_API_KEY, outputDimensionality: 768 });
}

export const connection = { connectionString: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5439/langchain" };

// ให้มาแล้ว: เปิด store บนตารางที่ระบุ คอลัมน์ id / embedding / content / metadata
export async function createStore(tableName: string): Promise<PGVectorStore> {
  return PGVectorStore.initialize(makeEmbeddings(), {
    postgresConnectionOptions: connection,
    tableName,
    dimensions: 768,
    columns: { idColumnName: "id", vectorColumnName: "embedding", contentColumnName: "content", metadataColumnName: "metadata" },
    distanceStrategy: "cosine",
  });
}

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07) และแม่แบบคำสั่งที่ตอบจากบริบทเท่านั้น (บทที่ 46)
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 150 });

export const ragPrompt = ChatPromptTemplate.fromMessages([
  ["system", "ตอบจากบริบทที่ให้เท่านั้น ถ้าบริบทไม่มีคำตอบ ให้ตอบว่า ไม่ทราบ"],
  ["human", "บริบท:\n{context}\n\nคำถาม: {question}"],
]);

// ให้มาแล้ว: ต่อ pageContent ของทุกเอกสารด้วยบรรทัดว่าง (บทที่ 47)
export function joinDocs(docs: Document[]): string {
  return docs.map((doc) => doc.pageContent).join("\n\n");
}

// ให้มาแล้ว: โหลดไฟล์ .txt ใน docs/ เป็น Document ที่มี metadata.source เป็นชื่อไฟล์ (บทที่ 39) แล้วเก็บลง store
export async function seedPolicies(store: PGVectorStore): Promise<number> {
  const dir = join(import.meta.dirname, "docs");
  const files = readdirSync(dir).filter((name) => name.endsWith(".txt")).sort();
  const docs = files.map((file) => new Document({ pageContent: readFileSync(join(dir, file), "utf8").trim(), metadata: { source: file } }));
  await store.addDocuments(docs);
  return docs.length;
}

export async function example() {
  const pool = new Pool(connection);
  await pool.query("drop table if exists ch49_example");
  const store = await createStore("ch49_example");
  await seedPolicies(store);

  const question = "พนักงานทำ remote ได้กี่วันต่อสัปดาห์";
  const docs = await store.asRetriever({ k: 2 }).invoke(question);
  const messages = await ragPrompt.formatMessages({ context: joinDocs(docs), question });
  const reply = await model.invoke(messages);
  console.log("คำตอบ:", reply.content);
  for (const doc of docs) console.log("  แหล่งที่มา:", doc.metadata.source);

  await pool.query("drop table if exists ch49_example");
  await pool.end();
  await store.end();
}

// ข้อ 1: เขียน answerWithSources(retriever, question) ให้ค้นเอกสารด้วย retriever ครั้งเดียว แล้วใช้ผลค้นชุดนั้นทั้งทำบริบทให้โมเดลตอบและดึงแหล่งที่มา: คืน { answer, sources } โดย answer เป็นข้อความที่โมเดลตอบ และ sources เป็นชื่อไฟล์จาก metadata.source ของเอกสารที่ค้นได้ ไม่มีชื่อซ้ำ และเรียงตามลำดับที่เจอครั้งแรก
// แนวทาง: เรียก retriever ด้วยคำถามหนึ่งครั้งแล้วเก็บผลไว้ ใช้ผลชุดเดิมทั้งทำบริบทและอ่าน metadata ของแต่ละเอกสาร — ไม่ต้องค้นซ้ำเพื่อเอาแหล่งที่มา และตัดชื่อไฟล์ที่ซ้ำออกก่อนคืน
export async function answerWithSources(retriever: BaseRetriever, question: string): Promise<{ answer: string; sources: string[] }> {
  const docs = await retriever.invoke(question);
  const messages = await ragPrompt.formatMessages({ context: joinDocs(docs), question });
  const reply = await model.invoke(messages);
  const answer = typeof reply.content === "string" ? reply.content : JSON.stringify(reply.content);
  const sources = [...new Set(docs.map((doc) => String(doc.metadata.source)))];
  return { answer, sources };
}
