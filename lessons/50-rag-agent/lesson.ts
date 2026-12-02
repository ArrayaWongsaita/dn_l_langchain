// บทที่ 50: agent ค้นเอกสารเอง
// ฝึกห่อการค้นเอกสารเป็นเครื่องมือ แล้วปล่อยให้ agent ตัดสินใจเองว่าจะเรียกมันหรือไม่
//
// ที่ผ่านมาเราตัดสินใจเองทุกครั้งว่าจะค้นเอกสารไหม แล้วยกผลค้นไปวางใน prompt ให้โมเดลตอบ (บทที่ 46–49)
// บทนี้กลับด้าน: เราห่อ retriever ของบทที่ 47 เป็นเครื่องมือ (tool ของบทที่ 24) แล้วให้ agent ของบทที่ 27 ถือไว้
// agent จึงเลือกเองได้ — คำถามเรื่องนโยบายค้นก่อนตอบ ส่วนคำทักทายตอบเองโดยไม่ต้องค้น
//
// วิธีรัน: pnpm lesson 50

import { Document } from "@langchain/core/documents";
import { AIMessage } from "@langchain/core/messages";
import { tool } from "@langchain/core/tools";
import { ChatGroq } from "@langchain/groq";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { PGVectorStore } from "@langchain/pgvector";
import { createAgent } from "langchain";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Pool } from "pg";
import { z } from "zod";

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

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07)
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 300 });

// ให้มาแล้ว: คำตอบของบทที่ 47 — ค้น store ด้วย retriever แล้วต่อ pageContent ของทุกเอกสารด้วยบรรทัดว่าง
export async function contextFor(store: PGVectorStore, question: string, k: number): Promise<string> {
  const docs = await store.asRetriever({ k }).invoke(question);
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

// ให้มาแล้ว: คำสั่งประจำตัวของ agent — บอกว่าเมื่อไรควรค้นนโยบายและเมื่อไรตอบเองได้
export const policySystemPrompt = "คุณเป็นผู้ช่วยเรื่องนโยบายของบริษัท: คำถามเรื่องการลา ค่าใช้จ่าย หรือการทำงานจากที่บ้าน ต้องเรียก search_policy ค้นก่อนตอบเสมอ ห้ามตอบจากความจำ ส่วนคำทักทายและเรื่องทั่วไปให้ตอบเองได้โดยไม่ต้องค้น";

// ให้มาแล้ว: agent ของบทที่ 27 ที่ถือเครื่องมือค้นนโยบายตัวเดียว ซึ่งประกอบจาก makePolicyTool ของคุณในข้อ 1
export function makePolicyAgent(store: PGVectorStore) {
  return createAgent({ model, tools: [makePolicyTool(store)], systemPrompt: policySystemPrompt });
}

export async function example() {
  const pool = new Pool(connection);
  await pool.query("drop table if exists ch50_example");
  const store = await createStore("ch50_example");
  await seedPolicies(store);

  // เครื่องมือที่ agent ใช้ค้น: ข้างในคือ contextFor ของบทที่ 47 — agent ไม่เห็นโค้ด เห็นแค่ชื่อ คำอธิบาย และค่าที่ส่งเข้ามา
  const searchPolicy = tool(async ({ question }) => contextFor(store, question, 2), {
    name: "search_policy",
    description: "ค้นนโยบายของบริษัท ใช้เมื่อถูกถามเรื่องการลา ค่าใช้จ่าย หรือการทำงานจากที่บ้าน",
    schema: z.object({ question: z.string().describe("คำถามเรื่องนโยบาย") }),
  });
  const agent = createAgent({ model, tools: [searchPolicy], systemPrompt: policySystemPrompt });

  for (const question of ["ลาพักร้อนได้กี่วัน", "สวัสดี"]) {
    const result = await agent.invoke({ messages: [{ role: "user", content: question }] });
    const used = result.messages.flatMap((message) => (AIMessage.isInstance(message) ? (message.tool_calls ?? []).map((call) => call.name) : []));
    const content = result.messages.at(-1)?.content;
    console.log(`ถาม: ${question} → ${used.length > 0 ? `เรียก ${used.join(", ")}` : "ตอบเองโดยไม่ค้น"}`);
    console.log(`  คำตอบ: ${typeof content === "string" ? content : JSON.stringify(content)}`);
  }

  await pool.query("drop table if exists ch50_example");
  await pool.end();
  await store.end();
}

// ข้อ 1: เขียน makePolicyTool(store) ให้คืนเครื่องมือของ LangChain ชื่อ "search_policy" ที่รับค่า { question: string } แล้วคืนบริบทที่ค้นจาก store ด้วยคำถามนั้น 2 อัน — คำอธิบายต้องบอก agent ว่าใช้กับคำถามเรื่องนโยบายของบริษัท
// แนวทาง: ห่อฟังก์ชันด้วย tool(...) ให้มันปิด store ไว้ข้างใน: เอาค่า question ที่ agent ส่งมาไปค้นด้วย contextFor ที่ให้มา ไม่ใช่คำถามตายตัว แล้วคืนข้อความบริบทที่ได้ พร้อมใส่ชื่อ คำอธิบาย และ schema ให้ครบ
export function makePolicyTool(store: PGVectorStore) {
  return tool(async ({ question }) => contextFor(store, question, 2), {
    name: "search_policy",
    description: "ค้นนโยบายของบริษัท ใช้เมื่อถูกถามเรื่องการลา ค่าใช้จ่าย หรือการทำงานจากที่บ้าน",
    schema: z.object({ question: z.string().describe("คำถามเรื่องนโยบาย") }),
  });
}
