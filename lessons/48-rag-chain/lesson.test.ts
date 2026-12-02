// ตัวตรวจของบท 48: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Document } from "@langchain/core/documents";
import { BaseRetriever } from "@langchain/core/retrievers";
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
const TABLE = "ch48_check";
const QUESTION = "พนักงานลาพักร้อนได้กี่วันต่อปี";

/** ตัวเลขวันลาพักร้อนต่อปี: อ่านจากไฟล์นโยบายจริง ไม่ได้เขียนตายตัวไว้ในตัวตรวจ */
function leaveDays(): string {
  const text = readFileSync(join(DOCS_DIR, "leave-policy.txt"), "utf8");
  const match = text.match(/ลาพักร้อน\s*(\d+)\s*วันต่อปี/);
  if (!match) fail("อ่านไฟล์ docs/leave-policy.txt แล้วไม่พบจำนวนวันลาพักร้อนต่อปี");
  return match[1];
}

function firstLine(error: unknown): string {
  return String((error as Error)?.message ?? error).split("\n")[0];
}

/** คำตอบของโมเดลตัดให้สั้นและเป็นบรรทัดเดียว พอเอาไปใส่ข้อความแจ้ง */
function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 80);
}

/** retriever ปลอม: ไม่แตะฐานข้อมูลหรือ API คืนเอกสารเดียว และจดไว้ว่าถูกเรียกตอนไหน */
class FakeRetriever extends BaseRetriever {
  lc_namespace = ["langchain", "retrievers", "fake"];
  questions: string[] = [];
  async _getRelevantDocuments(query: string): Promise<Document[]> {
    this.questions.push(query);
    return [new Document({ pageContent: "ข้อความจากเอกสารทดสอบ" })];
  }
}

/** โค้ดใต้ข้อ 1: ตัดบรรทัดคอมเมนต์ของข้อและบรรทัดชื่อฟังก์ชันออก เพื่อไม่ให้คำในคอมเมนต์หรือลายเซ็นนับเป็นโค้ด */
function exerciseCode(): string {
  const lines = stripComments(exerciseSource(readSource(LESSON_FILE), 1).split("\n").slice(1).join("\n"))
    .split("\n")
    .filter((line) => line.trim() !== "");
  if (/^\s*export\s+(async\s+)?function\s+makeRagChain/.test(lines[0] ?? "")) lines.shift();
  return lines.join("\n");
}

exercise(1, "ต่อ retriever, แม่แบบ, โมเดล และ parser เป็น chain ถามตอบจากเอกสาร", async () => {
  // ---------- 1) เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ ----------
  const fake = new FakeRetriever();
  let made: unknown = undefined;
  try {
    made = lesson.makeRagChain(fake as unknown as BaseRetriever);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    fail(`เรียก makeRagChain แล้วพัง: ${firstLine(error)}`);
  }
  if (typeof (made as { then?: unknown } | null)?.then === "function") {
    void (made as Promise<unknown>).catch(() => {});
    fail("makeRagChain ต้องคืน chain ไม่ใช่ Promise — เขียนเป็นสายของ .pipe ให้จบในฟังก์ชัน อย่าเรียก invoke หรือ await ข้างใน");
  }
  if (typeof made !== "object" || made === null || typeof (made as { invoke?: unknown }).invoke !== "function") {
    fail(`makeRagChain ต้องคืน chain ที่มีเมธอด invoke แต่ได้ ${made === null ? "null" : typeof made}`);
  }
  if (fake.questions.length > 0) {
    fail("สร้าง chain แล้ว retriever ถูกเรียกทันที: การค้นต้องเกิดตอนที่ chain ถูก invoke ไม่ใช่ตอนสร้าง");
  }

  // ---------- 2) รูปแบบของโค้ดในข้อ (ไม่แตะ API) ----------
  const code = exerciseCode();
  const pipes = code.match(/\.pipe\s*\(/g)?.length ?? 0;
  if (pipes < 2) {
    fail(`ต้องต่อขั้นตอนของ chain ด้วย .pipe อย่างน้อย 2 ครั้ง แต่ในข้อนี้พบ ${pipes} ครั้ง`);
  }
  if (!/\bragPrompt\b/.test(code)) fail("ต้องใช้ ragPrompt ที่ให้มา ไม่ใช่สร้างแม่แบบใหม่");
  if (!/\bmodel\b/.test(code)) fail("ต้องให้ model ที่ให้มาเป็นคนตอบ ไม่ใช่สร้างโมเดลใหม่ ข้ามโมเดลไป หรือเขียนคำตอบตายตัว");
  if (!/\bStringOutputParser\b/.test(code)) fail("ต้องมี StringOutputParser เป็นขั้นสุดท้าย เพื่อให้ chain คืนคำตอบเป็นข้อความ");
  if (!/\bretriever\b/.test(code)) fail("chain ต้องเริ่มจาก retriever ที่รับเข้ามาค้นเอกสารก่อน");
  if (!/\bjoinDocs\b/.test(code) && !/pageContent/.test(code)) {
    fail("ต้องเอา pageContent ของทุกเอกสารที่ค้นได้มารวมเป็นบริบทก้อนเดียว (ใช้ joinDocs ที่ให้มา)");
  }
  if (/\bawait\b/.test(code)) fail("ใน makeRagChain ห้ามใช้ await — การค้นเกิดตอนที่ chain ถูก invoke ไม่ใช่ตอนสร้าง chain");

  // ---------- 3) ของจริง: เก็บนโยบาย 3 ไฟล์ลงตารางของบทนี้ แล้วถามด้วย chain ของผู้เรียน ----------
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
    } catch (error) {
      fail(`เปิด store บนตาราง ${TABLE} ไม่ได้: ${firstLine(error)} — ตรวจว่า container ของคอร์สรันอยู่`);
    }
    await store.addDocuments(lesson.loadPolicyDocs());

    let answer: unknown = undefined;
    try {
      answer = await lesson.makeRagChain(store.asRetriever({ k: 2 })).invoke(QUESTION);
    } catch (error) {
      const line = firstLine(error);
      if (/Missing value for input variable/.test(line)) {
        fail(`เรียก chain ด้วยคำถามแล้วแม่แบบขาดค่า: ${line} — ขั้นก่อนหน้าแม่แบบต้องให้ทั้ง {context} และ {question} ครบ และคำถามเดิมต้องไหลผ่านมาถึงด้วย`);
      }
      fail(`เรียก chain ด้วยคำถามแล้วพัง: ${line} — ลำดับต้องเป็น retriever → joinDocs → ragPrompt → model → StringOutputParser`);
    }
    if (typeof answer !== "string") {
      fail(`chain ต้องคืนคำตอบเป็นข้อความ (string) แต่ได้ ${typeof answer}: ขั้นสุดท้ายต้องเป็น StringOutputParser`);
    }
    expectString(answer, "คำตอบจาก chain");

    const days = leaveDays();
    if (!answer.includes(days)) {
      fail(`เอกสารบอกว่าลาพักร้อนได้ ${days} วันต่อปี แต่คำตอบคือ "${oneLine(answer)}" — ตรวจว่าผลค้นจาก retriever ไปอยู่ใน {context} และคำถามเดิมไปอยู่ใน {question}`);
    }
  } finally {
    await pool.query(`drop table if exists ${TABLE}`).catch(() => {});
    if (store) await store.end().catch(() => {});
    await pool.end().catch(() => {});
  }
});
