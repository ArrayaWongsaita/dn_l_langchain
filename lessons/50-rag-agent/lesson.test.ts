// ตัวตรวจของบท 50: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Document } from "@langchain/core/documents";
import { AIMessage } from "@langchain/core/messages";
import type { BaseMessage } from "@langchain/core/messages";
import type { PGVectorStore } from "@langchain/pgvector";
import { Pool } from "pg";
import { exercise, expectEqual, expectString, fail, TodoError } from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const TABLE = "ch50_check";
const QUESTION = "ลาพักร้อนได้กี่วัน";
const DOCS_DIR = fileURLToPath(new URL("./docs", import.meta.url));
const LEAVE_DAYS = /ลาพักร้อน\s*(\d+)\s*วัน/.exec(readFileSync(join(DOCS_DIR, "leave-policy.txt"), "utf8"))?.[1] ?? "12";

/** เครื่องมือที่ผู้เรียนคืนมา: อ่านหลวมๆ ได้ทั้งของจริงและของที่ผิด */
type PolicyTool = { name?: unknown; description?: unknown; invoke?: (input: unknown) => Promise<unknown> };

function firstLine(error: unknown): string {
  return String((error as Error)?.message ?? error).split("\n")[0];
}

/** store ปลอม: จำคำถามกับจำนวนผลที่ถูกขอ แล้วคืนเอกสารปลอมหนึ่งอัน — ใช้ตรวจได้โดยไม่แตะฐานข้อมูลและไม่เรียก API */
function fakeStore(): { store: PGVectorStore; queries: string[]; ks: number[] } {
  const queries: string[] = [];
  const ks: number[] = [];
  const docsFor = (query: string) => [new Document({ pageContent: `บริบทปลอมของคำถาม: ${query}`, metadata: { source: "fake.txt" } })];
  const store = {
    asRetriever: ({ k }: { k?: number } = {}) => ({
      invoke: async (query: string) => {
        queries.push(query);
        ks.push(Number(k));
        return docsFor(query);
      },
    }),
    similaritySearch: async (query: string, k?: number) => {
      queries.push(query);
      ks.push(Number(k));
      return docsFor(query);
    },
  } as unknown as PGVectorStore;
  return { store, queries, ks };
}

/** ชื่อเครื่องมือที่ agent ขอเรียก เรียงตามลำดับที่อยู่ใน messages */
function toolNames(messages: BaseMessage[]): string[] {
  return messages.flatMap((message) => (AIMessage.isInstance(message) ? (message.tool_calls ?? []).map((call) => call.name) : []));
}

exercise(1, "ห่อการค้นนโยบายเป็นเครื่องมือให้ agent เรียกเอง", async () => {
  // ---------- 1) เรียกฟังก์ชันของผู้เรียนก่อน ด้วย store ปลอม (ไม่แตะฐานข้อมูล ไม่เรียก API) ----------
  const fake = fakeStore();
  let built: unknown;
  try {
    built = lesson.makePolicyTool(fake.store);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    fail(`เรียก makePolicyTool แล้วพังตั้งแต่ยังไม่ได้ใช้: ${firstLine(error)}`);
  }

  // ---------- 2) ต้องเป็นเครื่องมือของ LangChain ไม่ใช่ฟังก์ชันธรรมดา และต้องมีชื่อกับคำอธิบายที่ agent อ่าน ----------
  const tool = built as PolicyTool;
  const invoke = tool.invoke;
  if (typeof invoke !== "function") {
    fail("ต้องคืนเครื่องมือที่สร้างด้วย tool(...) ซึ่งมี .invoke ให้ agent เรียก ไม่ใช่ฟังก์ชันธรรมดา — agent เห็นแค่ชื่อ คำอธิบาย และ schema ของเครื่องมือ");
  }
  expectEqual(tool.name, "search_policy", "ชื่อเครื่องมือ");
  const description = tool.description;
  expectString(description, "คำอธิบายของเครื่องมือ (agent ใช้ตัดสินใจว่าจะเรียกเมื่อไร)");
  if (!/นโยบาย|policy/i.test(description)) {
    fail(`คำอธิบายเครื่องมือต้องบอกว่าใช้กับคำถามเรื่องนโยบายของบริษัท (การลา ค่าใช้จ่าย การทำงานจากที่บ้าน) แต่ได้ "${description.slice(0, 60)}"`);
  }

  // ---------- 3) เรียกเครื่องมือด้วยคำถาม แล้วดูว่ามันค้นด้วยคำถามนั้นจริง (ไม่เรียกโมเดล) ----------
  let context: unknown;
  try {
    context = await invoke.call(tool, { question: QUESTION });
  } catch (error) {
    fail(`เรียกเครื่องมือด้วย { question } แล้วพัง: ${firstLine(error)} — schema ต้องรับค่าเป็น key ชื่อ question และฟังก์ชันต้องคืนข้อความ`);
  }
  if (Array.isArray(context)) fail("เครื่องมือคืน Document[] กลับไป: ต้องคืน pageContent ที่ต่อกันเป็นข้อความเดียว (ใช้ contextFor ที่ให้มา)");
  expectString(context, "บริบทที่เครื่องมือคืน (ต้องเป็นข้อความจาก contextFor)");
  if (fake.queries.length !== 1) {
    fail(`เครื่องมือค้นเอกสาร ${fake.queries.length} ครั้ง: เรียกค้นหนึ่งครั้งด้วยคำถามที่ agent ส่งเข้ามา (ใช้ contextFor ที่ให้มา)`);
  }
  if (fake.queries[0] !== QUESTION) {
    fail(`เครื่องมือค้นด้วย "${fake.queries[0]}" แทนคำถามที่ถูกส่งเข้ามา "${QUESTION}": ต้องเอาค่า question ที่ได้รับไปค้น ไม่ใช่คำถามตายตัว`);
  }
  if (!context.includes(QUESTION)) {
    fail("บริบทที่คืนไม่มีเนื้อหาของเอกสารที่ค้นด้วยคำถามนั้น: คืนข้อความที่ contextFor ให้มา ไม่ใช่ข้อความที่เขียนเอง");
  }
  if (!(Number(fake.ks[0]) >= 1)) {
    fail(`เครื่องมือขอผลค้น ${fake.ks[0]} เอกสาร: ต้องขออย่างน้อยหนึ่งเอกสาร (k) คำถามจึงจะได้บริบทกลับมา`);
  }

  // ---------- 4) ของจริง: ตารางของบทนี้ นโยบาย 3 ไฟล์ เครื่องมือ และ agent ----------
  const pool = new Pool(lesson.connection);
  let store: PGVectorStore | undefined;
  try {
    try {
      await pool.query(`drop table if exists ${TABLE}`);
    } catch (error) {
      fail(`ต่อฐานข้อมูล Postgres ไม่ได้: ${firstLine(error)} — ตรวจว่า container ของคอร์สรันอยู่`);
    }
    try {
      store = await lesson.createStore(TABLE);
      await lesson.seedPolicies(store);
    } catch (error) {
      fail(`เตรียมตาราง ${TABLE} ไม่ได้: ${firstLine(error)} — ตรวจว่า container ของคอร์สรันอยู่`);
    }
    const seeded = store!;

    const real = lesson.makePolicyTool(seeded) as PolicyTool;
    const realInvoke = real.invoke;
    if (typeof realInvoke !== "function") fail("เครื่องมือที่ได้จาก store จริงไม่มี .invoke: ต้องสร้างด้วย tool(...)");
    let realContext: unknown;
    try {
      realContext = await realInvoke.call(real, { question: QUESTION });
    } catch (error) {
      fail(`เรียกเครื่องมือกับตารางจริงแล้วพัง: ${firstLine(error)}`);
    }
    expectString(realContext, "บริบทที่ค้นจากตารางจริง");
    if (!realContext.includes(LEAVE_DAYS)) {
      fail(`บริบทที่ค้นได้ไม่มีนโยบายการลา (ลาพักร้อน ${LEAVE_DAYS} วันต่อปี): คืนเนื้อหาของเอกสารที่ contextFor ค้นมา`);
    }

    let agent: ReturnType<typeof lesson.makePolicyAgent> | undefined;
    try {
      agent = lesson.makePolicyAgent(seeded);
    } catch (error) {
      fail(`ประกอบ agent จากเครื่องมือที่คุณคืนมาไม่ได้: ${firstLine(error)}`);
    }
    if (!agent) fail("ประกอบ agent จากเครื่องมือที่คุณคืนมาไม่ได้");

    let used: string[] = [];
    let answer = "";
    try {
      const result = await agent.invoke({ messages: [{ role: "user", content: "ทำ remote ได้กี่วันต่อสัปดาห์" }] });
      used = toolNames(result.messages as BaseMessage[]);
      const last = result.messages[result.messages.length - 1];
      answer = typeof last.content === "string" ? last.content : JSON.stringify(last.content);
    } catch (error) {
      fail(`ถาม agent ด้วยคำถามเรื่องนโยบายแล้วพัง: ${firstLine(error)}`);
    }
    if (!used.includes("search_policy")) {
      fail(`agent ตอบเรื่องนโยบายโดยไม่เรียก search_policy (เครื่องมือที่ใช้: ${used.join(", ") || "ไม่มี"}): agent ต้องเห็นเครื่องมือนี้พร้อมคำอธิบายที่บอกว่าใช้เมื่อไร`);
    }
    expectString(answer, "คำตอบของ agent");

    // คำถามทักทาย: ไม่ตรวจว่า agent ต้องไม่ค้น (โมเดลตัดสินใจเองได้) แค่ให้มันได้ลองตอบ
    try {
      await agent.invoke({ messages: [{ role: "user", content: "สวัสดี" }] });
    } catch {
      // ไม่ตรวจ: โมเดลอาจช้าหรือติด limit และข้อนี้ไม่ใช่สาระของบท
    }
  } finally {
    await pool.query(`drop table if exists ${TABLE}`).catch(() => {});
    if (store) await store.end().catch(() => {});
    await pool.end().catch(() => {});
  }
});
