// ตัวตรวจของบท 49: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Document } from "@langchain/core/documents";
import { AIMessage } from "@langchain/core/messages";
import type { BaseRetriever } from "@langchain/core/retrievers";
import type { PGVectorStore } from "@langchain/pgvector";
import { Pool } from "pg";
import {
  exercise,
  expectString,
  fail,
  readSource,
  exerciseSource,
  stripComments,
  TodoError,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));
const DOCS_DIR = fileURLToPath(new URL("./docs", import.meta.url));
const TABLE = "ch49_check";
const QUESTION = "พนักงานลาพักร้อนได้กี่วัน";

/** คำตอบที่โมเดลปลอมตอบ ใช้ตรวจว่ารับข้อความจากโมเดลมาทั้งดุ้น ไม่ใช่ทั้ง message */
const FAKE_ANSWER = "ลาพักร้อนได้ 12 วันต่อปี";

/** เอกสารปลอม: ไฟล์แรกมาสองอัน แหล่งที่มาที่ถูกจึงเป็นชื่อไฟล์ไม่ซ้ำ เรียงตามที่เจอครั้งแรก */
const FAKE_DOCS = [
  new Document({ pageContent: "ลาพักร้อนได้ปีละ 12 วัน", metadata: { source: "leave-policy.txt" } }),
  new Document({ pageContent: "เบิกค่าเดินทางได้ไม่เกิน 500 บาทต่อวัน", metadata: { source: "expense-policy.txt" } }),
  new Document({ pageContent: "ลาป่วยได้ 30 วันต่อปี", metadata: { source: "leave-policy.txt" } }),
];

function firstLine(error: unknown): string {
  return String((error as Error)?.message ?? error).split("\n")[0];
}

/** ข้อความที่ส่งเข้าโมเดล: string, array ของข้อความ หรือ message ที่มี content */
function textOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(textOf).join("\n");
  if (value !== null && typeof value === "object") {
    const content = (value as { content?: unknown }).content;
    if (content !== undefined) return textOf(content);
    return JSON.stringify(value);
  }
  return String(value ?? "");
}

/** แหล่งที่มาที่ถูกต้อง: ชื่อไฟล์จาก metadata.source ของเอกสารที่ค้นได้ ชื่อซ้ำนับครั้งเดียว เรียงตามที่เจอครั้งแรก */
function expectSources(value: unknown, docs: Document[]): void {
  if (!Array.isArray(value)) fail(`sources ต้องเป็น array ของชื่อไฟล์ แต่ได้ ${typeof value}`);
  if (value.length === 0) fail("sources ว่าง: ต้องมีชื่อไฟล์ของเอกสารที่ใช้ตอบอย่างน้อยหนึ่งชื่อ");
  const expected = [...new Set(docs.map((doc) => String(doc.metadata.source)))];
  value.forEach((source) => {
    if (typeof source !== "string") {
      fail(`sources ต้องเป็นข้อความทุกตัว แต่ได้ ${source === undefined ? "undefined" : typeof source} — อ่านชื่อไฟล์จาก metadata.source ของเอกสาร`);
    }
    if (!expected.includes(source)) {
      fail(`sources มี ${JSON.stringify(source)} ซึ่งไม่ใช่ metadata.source ของเอกสารที่ค้นได้ (${expected.join(", ")}): ใส่ชื่อไฟล์ตรงๆ ไม่ใช่ path เต็มและไม่ใช่ pageContent`);
    }
  });
  if (value.length !== expected.length) {
    fail(`เอกสารที่ค้นได้มาจาก ${expected.length} ไฟล์ (ชื่อซ้ำนับครั้งเดียว) แต่ sources มี ${value.length} ชื่อ: เอาชื่อไฟล์ของทุกเอกสารที่ค้นได้และเก็บชื่อซ้ำไว้ครั้งเดียว`);
  }
  value.forEach((source, index) => {
    if (source !== expected[index]) {
      fail(`sources อันที่ ${index + 1} คือ ${JSON.stringify(source)} แต่ควรเป็น ${JSON.stringify(expected[index])}: เรียงตามลำดับที่เอกสารถูกค้นเจอ`);
    }
  });
}

/** เรียกฟังก์ชันของผู้เรียนโดยให้โมเดลตอบข้อความตายตัว: ไม่เรียก API เลย และคืนข้อความที่ผู้เรียนส่งเข้าโมเดลมาด้วย */
async function runWithFakeModel(retriever: BaseRetriever, question: string): Promise<{ value: unknown; prompt: string }> {
  const fake = lesson.model as unknown as { invoke: (input: unknown) => Promise<unknown> };
  const original = fake.invoke;
  let prompt = "";
  fake.invoke = async (input: unknown) => {
    prompt = textOf(input);
    return new AIMessage(FAKE_ANSWER);
  };
  try {
    return { value: await lesson.answerWithSources(retriever, question), prompt };
  } finally {
    fake.invoke = original;
  }
}

exercise(1, "ตอบพร้อมบอกแหล่งที่มาของคำตอบ", async () => {
  // ---------- 1) เรียกฟังก์ชันของผู้เรียนก่อน ด้วยเอกสารปลอมและโมเดลปลอม (ไม่แตะ API ไม่แตะฐานข้อมูล) ----------
  let calls = 0;
  const fakeRetriever = {
    invoke: async () => {
      calls++;
      return FAKE_DOCS;
    },
  } as unknown as BaseRetriever;

  let ran: { value: unknown; prompt: string } = { value: undefined, prompt: "" };
  try {
    ran = await runWithFakeModel(fakeRetriever, QUESTION);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    fail(`เรียก answerWithSources แล้วพัง: ${firstLine(error)}`);
  }

  // ---------- 2) ค้นครั้งเดียว ----------
  if (calls !== 1) {
    fail(`retriever ถูกเรียก ${calls} ครั้ง: ค้นครั้งเดียวแล้วใช้ผลชุดเดิมทั้งทำบริบทและดึงแหล่งที่มา`);
  }

  // ---------- 3) รูปร่างของค่าที่คืนและแหล่งที่มา ----------
  const value: unknown = ran.value;
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(`ต้องคืน object { answer, sources } แต่ได้ ${Array.isArray(value) ? "array" : value === null ? "null" : typeof value}`);
  }
  const result = value as { answer?: unknown; sources?: unknown };
  if (typeof result.answer !== "string") {
    fail(`answer ต้องเป็นข้อความที่โมเดลตอบ ไม่ใช่ ${Array.isArray(result.answer) ? "array" : typeof result.answer} ทั้งก้อน — เอาเฉพาะ content ของข้อความ`);
  }
  if (result.answer.trim() !== FAKE_ANSWER) {
    fail(`answer ควรเป็นข้อความที่โมเดลตอบ "${FAKE_ANSWER}" แต่ได้ "${result.answer.trim().slice(0, 80)}"`);
  }
  expectSources(result.sources, FAKE_DOCS);

  // ---------- 4) เอกสารชุดที่ค้นได้ต้องกลายเป็นบริบทที่ส่งเข้าโมเดล ----------
  for (const doc of FAKE_DOCS) {
    if (!ran.prompt.includes(doc.pageContent)) {
      fail(`ข้อความที่ส่งเข้าโมเดลไม่มี "${doc.pageContent}": ทำบริบทจากเอกสารชุดเดียวกับที่ดึงแหล่งที่มา`);
    }
  }

  // ---------- 5) รูปแบบของโค้ดในข้อ (ไม่แตะ API) ----------
  const code = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/metadata/.test(code) || !/source/.test(code)) {
    fail("ข้อนี้ต้องอ่าน metadata.source ของ Document ที่ค้นได้ ไม่ใช่เดาชื่อไฟล์ขึ้นมาเอง");
  }

  // ---------- 6) ของจริง: ตารางของบทนี้ นโยบาย 3 ไฟล์ และ retriever จริง ----------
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

    const real = store!.asRetriever({ k: 3 });
    let count = 0;
    let found: Document[] = [];
    const counted = {
      invoke: async (question: string) => {
        count++;
        found = (await real.invoke(question)) as unknown as Document[];
        return found;
      },
    } as unknown as BaseRetriever;

    let asked: { answer: string; sources: string[] } = { answer: "", sources: [] };
    try {
      asked = await lesson.answerWithSources(counted, QUESTION);
    } catch (error) {
      if (error instanceof TodoError) throw error;
      fail(`เรียก answerWithSources กับตารางจริงแล้วพัง: ${firstLine(error)}`);
    }

    if (count !== 1) {
      fail(`retriever ตัวจริงถูกเรียก ${count} ครั้ง: ค้นครั้งเดียวแล้วใช้ผลชุดเดิมทั้งทำบริบทและดึงแหล่งที่มา`);
    }
    if (found.length === 0) {
      fail(`ค้นในตาราง ${TABLE} ไม่ได้เอกสารเลย: ตรวจการเก็บเอกสารด้วย seedPolicies ที่ให้มาก่อน`);
    }
    expectSources(asked.sources, found);
    if (!asked.sources.includes("leave-policy.txt")) {
      fail(`sources ไม่มี "leave-policy.txt" (ได้ ${JSON.stringify(asked.sources)}): คำถามเรื่องการลาต้องได้ชื่อไฟล์ของเอกสารที่ตอบ`);
    }
    expectString(asked.answer, "answer");
    const days = /ลาพักร้อน\s*(\d+)\s*วัน/.exec(readFileSync(join(DOCS_DIR, "leave-policy.txt"), "utf8"))?.[1] ?? "12";
    if (!asked.answer.includes(days)) {
      fail(`นโยบายการลาบอกว่าลาพักร้อนได้ ${days} วัน แต่คำตอบคือ "${asked.answer.replace(/\s+/g, " ").trim().slice(0, 80)}": ตอบจากบริบทที่ค้นมา`);
    }
  } finally {
    await pool.query(`drop table if exists ${TABLE}`).catch(() => {});
    if (store) await store.end().catch(() => {});
    await pool.end().catch(() => {});
  }
});
