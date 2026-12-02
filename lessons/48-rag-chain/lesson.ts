// บทที่ 48: ถามตอบจากเอกสาร (RAG)
// ฝึกต่อ retriever, แม่แบบจากบทที่ 46, โมเดล และ parser เป็น chain เดียวที่รับคำถามแล้วคืนคำตอบ
//
// RAG คือการให้โมเดลตอบจากเอกสารของเรา: ค้นเอกสารที่เกี่ยวข้องก่อน แล้ววางผลค้นลงในคำขอพร้อมคำถาม
// บทที่ 46 วางบริบทเอง บทที่ 47 ห่อการค้นเป็น retriever — บทนี้ต่อสองอย่างนั้นเข้าด้วยกัน
// ทุกขั้นรับค่าหนึ่งแล้วคืนอีกอย่างหนึ่ง จึงต่อกันด้วย .pipe ได้ทั้งสาย แต่แม่แบบต้องการสองค่าพร้อมกัน
// จึงต้องประกอบเป็น object ที่มีสอง key และคำถามเดิมต้องไหลผ่านลงไปถึงแม่แบบด้วย
//
// วิธีรัน: pnpm lesson 48

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Document } from "@langchain/core/documents";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import type { BaseRetriever } from "@langchain/core/retrievers";
import { RunnableMap, RunnablePassthrough, type Runnable } from "@langchain/core/runnables";
import { ChatGroq } from "@langchain/groq";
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

// ให้มาแล้ว: เอกสารนโยบาย 3 ไฟล์จากบทที่ 39 — Document หนึ่งอันต่อไฟล์ metadata.source เป็นชื่อไฟล์
export function loadPolicyDocs(): Document[] {
  const dir = join(import.meta.dirname, "docs");
  const names = readdirSync(dir).filter((name) => name.endsWith(".txt")).sort();
  return names.map((name) => new Document({ pageContent: readFileSync(join(dir, name), "utf8"), metadata: { source: name } }));
}

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07)
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 150 });

// ให้มาแล้ว: แม่แบบคำสั่งของบอทที่ตอบจากบริบท (คำตอบของบทที่ 46) — ช่อง {context} กับ {question}
export const ragPrompt = ChatPromptTemplate.fromMessages([
  ["system", "ตอบคำถามโดยใช้ข้อความในบริบทที่ให้มาเท่านั้น ห้ามใช้ความรู้ของคุณเอง ถ้าบริบทไม่มีคำตอบ ให้ตอบสั้นๆ ว่า ไม่ทราบ เท่านั้น"],
  ["human", "บริบท:\n{context}\n\nคำถาม: {question}"],
]);

// ให้มาแล้ว: รวม pageContent ของทุกเอกสารที่ค้นได้เป็นข้อความก้อนเดียว คั่นด้วยบรรทัดว่าง
export function joinDocs(docs: Document[]): string {
  return docs.map((doc) => doc.pageContent).join("\n\n");
}

export async function example() {
  const pool = new Pool(connection);
  await pool.query("drop table if exists ch48_policy");
  const store = await createStore("ch48_policy");
  await store.addDocuments(loadPolicyDocs());
  const question = "ลาพักร้อนต้องยื่นคำขอล่วงหน้ากี่วัน";
  const retriever = store.asRetriever({ k: 2 });

  // ห้าขั้นของ RAG เขียนทีละขั้นด้วย await ก่อน ยังไม่ได้ต่อเป็น chain
  const docs = await retriever.invoke(question); // 1) ค้นเอกสารที่ใกล้คำถามที่สุด
  const context = joinDocs(docs); // 2) รวมผลค้นเป็นบริบทก้อนเดียว
  const messages = await ragPrompt.formatMessages({ context, question }); // 3) เติมบริบทกับคำถามลงแม่แบบ
  const reply = await model.invoke(messages); // 4) ให้โมเดลตอบจากบริบทนั้น
  const answer = await new StringOutputParser().invoke(reply); // 5) ดึงข้อความล้วนออกมา

  console.log("ค้นได้", docs.length, "เอกสาร:", docs.map((doc) => doc.pageContent.split("\n")[0]).join(" · "));
  console.log("คำตอบ →", answer);
  await pool.query("drop table if exists ch48_policy");
  await pool.end();
  await store.end();
}

// ข้อ 1: เขียน makeRagChain(retriever) ให้คืน chain เดียวที่รับคำถามเป็นข้อความแล้วคืนคำตอบเป็นข้อความ: ค้นด้วย retriever รวมผลค้นเป็นบริบทด้วย joinDocs เติมลง ragPrompt พร้อมคำถามเดิม ถาม model แล้วแปลงคำตอบเป็นข้อความ โดยต่อทุกขั้นด้วย .pipe และไม่ใช้ await ในฟังก์ชันนี้
// แนวทาง: เริ่มจาก retriever แล้วต่อด้วยการรวมผลค้น จากนั้นประกอบค่าที่แม่แบบต้องการให้ครบทั้งสองช่อง (คำถามเดิมต้องผ่านลงมาด้วย) แล้วต่อแม่แบบ โมเดล และ parser ตามลำดับที่ข้อมูลไหล
export function makeRagChain(retriever: BaseRetriever): Runnable<string, string> {
  return RunnableMap.from({
    context: retriever.pipe(joinDocs),
    question: new RunnablePassthrough(),
  })
    .pipe(ragPrompt)
    .pipe(model)
    .pipe(new StringOutputParser());
}
