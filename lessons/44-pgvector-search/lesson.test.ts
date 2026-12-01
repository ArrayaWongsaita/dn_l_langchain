// ตัวตรวจของบท 44: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { Document } from "@langchain/core/documents";
import type { PGVectorStore } from "@langchain/pgvector";
import { Pool } from "pg";
import {
  exercise,
  expectEqual,
  fail,
  readSource,
  exerciseSource,
  stripComments,
  TodoError,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));
const TABLE = "ch44_check";

/** ห้าโน้ตในตาราง: สามอันเรื่องอาหาร ที่เหลือคนละเรื่อง ใช้ดูว่าคำถามเรื่องอาหารได้โน้ตอาหารก่อนจริง */
const FOOD = ["วิธีทำผัดกะเพราไข่ดาว", "สูตรต้มยำกุ้งน้ำข้น", "ส่วนผสมของแกงเขียวหวาน"];
const NOTES = [
  { text: FOOD[0], topic: "อาหาร" },
  { text: FOOD[1], topic: "อาหาร" },
  { text: FOOD[2], topic: "อาหาร" },
  { text: "วันนี้อากาศร้อนมาก ฝนไม่ตก", topic: "อากาศ" },
  { text: "บอลไทยเมื่อคืนเสมอกัน 1-1", topic: "กีฬา" },
];

/** store ปลอม: ไม่แตะฐานข้อมูลหรือ API คืนคู่ [Document, ระยะทาง] ที่เรียงใกล้สุดมาก่อน และจดว่าได้ query กับ k อะไรไป */
class FakeStore {
  calls: { query: string; k: number | undefined }[] = [];
  async similaritySearchWithScore(query: string, k?: number): Promise<[Document, number][]> {
    this.calls.push({ query, k });
    return [
      [new Document({ pageContent: "ผัดไทยใส่ไข่", metadata: { topic: "อาหาร" } }), 0.12],
      [new Document({ pageContent: "ต้มยำกุ้ง", metadata: { topic: "อาหาร" } }), 0.34],
      [new Document({ pageContent: "ตารางบอลคืนนี้", metadata: { topic: "กีฬา" } }), 0.57],
    ];
  }
  async similaritySearch(): Promise<Document[]> {
    throw new Error("similaritySearch คืนแค่เอกสาร ไม่มีคะแนน — บทนี้ต้องใช้เมธอดที่ให้คะแนนด้วย");
  }
}

function firstLine(error: unknown): string {
  return String((error as Error)?.message ?? error).split("\n")[0];
}

/** ตรวจผลที่แปลงแล้ว: object ที่มี text กับ score และคงลำดับที่ store คืนมา */
function expectItems(value: unknown, expectedTexts: string[], expectedScores: number[]): void {
  if (!Array.isArray(value)) fail(`ต้องคืน array ของ { text, score } แต่ได้ ${typeof value}`);
  if (value.length !== expectedTexts.length) {
    fail(`store คืน ${expectedTexts.length} ผล แต่ได้ ${value.length} ผล: ต้องคืนผลทุกอันที่ store ให้มา`);
  }

  value.forEach((raw, index) => {
    const n = index + 1;
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      const shape = Array.isArray(raw) ? "คู่ [Document, ระยะทาง] จาก store" : typeof raw;
      fail(`ผลอันที่ ${n} ต้องเป็น object ที่มี text กับ score ไม่ใช่ ${shape}`);
    }
    const item = raw as Record<string, unknown>;
    if (typeof item.text !== "string") {
      fail(`text ของผลอันที่ ${n} ต้องเป็นข้อความจาก pageContent ของเอกสาร แต่ได้ ${typeof item.text}`);
    }
    if (typeof item.score !== "number") {
      fail(`score ของผลอันที่ ${n} ต้องเป็นตัวเลขที่ store คืนมา แต่ได้ ${typeof item.score}`);
    }
    if (item.text !== expectedTexts[index]) {
      fail(`ผลอันที่ ${n} คือ "${item.text}" แต่ควรเป็น "${expectedTexts[index]}": ต้องคงลำดับจากใกล้สุดไปไกลสุดตามที่ store คืนมา`);
    }
    if (item.score !== expectedScores[index]) {
      fail(`score ของผลอันที่ ${n} คือ ${item.score} แต่ store คืน ${expectedScores[index]}: ต้องใช้คะแนนที่ store ให้มาตรงๆ`);
    }
  });
}

exercise(1, "ค้นโน้ตที่ใกล้คำถามที่สุด", async () => {
  // ---------- 1) k <= 0: ต้องคืน array ว่างโดยไม่แตะ store (ถ้ายังเป็น stub จะได้ 📝) ----------
  const throwingStore = {
    similaritySearchWithScore: () => {
      throw new Error("must not be called");
    },
  } as unknown as PGVectorStore;

  for (const k of [0, -2]) {
    let empty: unknown = undefined;
    try {
      empty = await lesson.findRelated(throwingStore, "สูตรอาหาร", k);
    } catch (error) {
      if (error instanceof TodoError) throw error;
      if (firstLine(error).includes("must not be called")) {
        fail(`k=${k} แล้วโค้ดยังเรียก store: k <= 0 ต้องคืน array ว่างกลับไปทันที`);
      }
      fail(`k=${k} แล้วโค้ดพัง: ${firstLine(error)}`);
    }
    if (!Array.isArray(empty) || empty.length !== 0) {
      fail(`k=${k} ต้องได้ array ว่าง แต่ได้ ${JSON.stringify(empty)}`);
    }
  }

  // ---------- 2) รูปแบบของโค้ดในข้อ (ไม่แตะ API) ----------
  const code = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/similaritySearchWithScore\s*\(/.test(code)) {
    fail("ในข้อนี้ต้องเรียกเมธอดค้นของ store ที่คืนคะแนนมาด้วย คือตัวที่ลงท้ายด้วย WithScore");
  }

  // ---------- 3) store ปลอม: ตรวจการแปลงผล ลำดับ และค่าที่ส่งต่อเข้า store (ไม่แตะ API) ----------
  const fake = new FakeStore();
  let mapped: unknown = undefined;
  try {
    mapped = await lesson.findRelated(fake as unknown as PGVectorStore, "เมนูอาหาร", 3);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    fail(`เรียก findRelated กับ store ปลอมแล้วพัง: ${firstLine(error)} — ตรวจว่า await ผลของ store ก่อนเอาไปใช้ต่อ`);
  }
  expectEqual(fake.calls.length, 1, "จำนวนครั้งที่เรียก store");
  if (fake.calls[0].query !== "เมนูอาหาร") {
    fail(`ส่ง query "เมนูอาหาร" เข้ามา แต่โค้ดส่ง "${String(fake.calls[0].query)}" ให้ store: ต้องส่ง query ที่รับเข้ามาต่อไป`);
  }
  if (fake.calls[0].k !== 3) {
    fail(`ส่ง k=3 เข้ามา แต่โค้ดส่ง k=${String(fake.calls[0].k)} ให้ store: ต้องส่ง k ที่รับเข้ามาต่อไป`);
  }
  expectItems(mapped, ["ผัดไทยใส่ไข่", "ต้มยำกุ้ง", "ตารางบอลคืนนี้"], [0.12, 0.34, 0.57]);

  // ---------- 4) ฐานข้อมูลจริง: เก็บโน้ตห้าอันแล้วค้นด้วยความหมาย ----------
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

    const saved = await lesson.saveNotes(store, NOTES);
    if (saved !== NOTES.length) {
      fail(`เก็บโน้ตลงตารางได้ ${saved} อันจาก ${NOTES.length} อัน: ตรวจ saveNotes ที่ให้มาก่อน`);
    }

    const top = await lesson.findRelated(store, "สูตรอาหาร", 2);
    if (!Array.isArray(top)) fail(`ต้องคืน array ของ { text, score } แต่ได้ ${typeof top}`);
    if (top.length !== 2) {
      fail(`ขอ k=2 จากตารางที่มี ${NOTES.length} แถว: ต้องได้ 2 ผล แต่ได้ ${top.length} — k คือจำนวนผลสูงสุดที่ขอ`);
    }
    top.forEach((item, index) => {
      if (typeof item?.text !== "string" || item.text.trim() === "") {
        fail(`text ของผลอันที่ ${index + 1} ต้องเป็นข้อความของโน้ตที่เก็บไว้`);
      }
      if (typeof item?.score !== "number") {
        fail(`score ของผลอันที่ ${index + 1} ต้องเป็นตัวเลข (ระยะทาง) ที่ store คืนมา แต่ได้ ${typeof item?.score}`);
      }
    });
    if (!FOOD.includes(top[0].text)) {
      fail(`ผลอันแรกของคำถามเรื่องอาหารคือ "${top[0].text}" ซึ่งไม่ใช่โน้ตเรื่องอาหาร: คำถามเรื่องอาหารต้องได้โน้ตเรื่องอาหารก่อน`);
    }

    const all = await lesson.findRelated(store, "สูตรอาหาร", 10);
    if (!Array.isArray(all) || all.length !== NOTES.length) {
      const got = Array.isArray(all) ? all.length : typeof all;
      fail(`ขอ k=10 จากตารางที่มี ${NOTES.length} แถว: ต้องได้ ${NOTES.length} ผล แต่ได้ ${got} — k คือจำนวนสูงสุดที่ขอ ไม่ใช่จำนวนที่ต้องมี`);
    }
  } finally {
    await pool.query(`drop table if exists ${TABLE}`).catch(() => {});
    if (store) await store.end().catch(() => {});
    await pool.end().catch(() => {});
  }
});
