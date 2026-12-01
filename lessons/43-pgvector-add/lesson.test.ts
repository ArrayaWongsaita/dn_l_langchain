// ตัวตรวจของบท 43: ผู้เรียนไม่ต้องแก้ไฟล์นี้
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
const TABLE = "ch43_check";

type Note = { text: string; topic: string };

const NOTES: Note[] = [
  { text: "ลาป่วยได้ปีละ 30 วัน", topic: "วันลา" },
  { text: "เบิกค่าเดินทางได้เดือนละ 2,000 บาท", topic: "เบิกจ่าย" },
  { text: "ทำงานที่บ้านได้สัปดาห์ละ 2 วัน", topic: "สถานที่ทำงาน" },
];
/** สองโน้ตสำหรับตรวจกับ store ปลอม: จำนวนต่างจากตอนตรวจกับฐานข้อมูล จะได้จับค่าที่คืนแบบตายตัวได้ */
const PAIR = NOTES.slice(0, 2);

/** store ปลอม: ไม่แตะฐานข้อมูลหรือ API แค่จดว่าได้เอกสารอะไรไปกี่ครั้ง */
class FakeStore {
  calls = 0;
  docs: Document[] = [];
  async addDocuments(docs: Document[]): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 5));
    this.calls += 1;
    this.docs.push(...docs);
  }
}

function firstLine(error: unknown): string {
  return String((error as Error)?.message ?? error).split("\n")[0];
}

/** ตรวจเอกสารที่ store ได้รับ: ต้องเป็น Document, pageContent คือข้อความของโน้ต, metadata.topic คือหัวข้อของโน้ตนั้น */
function expectDocs(docs: Document[], notes: Note[]): void {
  const byText = new Map<string, Document>();
  for (const doc of docs) {
    if (!(doc instanceof Document)) {
      fail("สิ่งที่ส่งให้ store ต้องเป็น Document ที่สร้างด้วย new Document(...) ไม่ใช่ object ธรรมดา");
    }
    byText.set(doc.pageContent, doc);
  }

  for (const note of notes) {
    const doc = byText.get(note.text);
    if (!doc) {
      fail(`ไม่มีเอกสารที่ pageContent เป็น "${note.text}": pageContent ต้องเป็นข้อความของโน้ต ไม่ใช่ topic`);
    }
    const metadata = (doc.metadata ?? {}) as Record<string, unknown>;
    if (!("topic" in metadata)) {
      const keys = Object.keys(metadata).join(", ");
      fail(`metadata ของ "${note.text}" ต้องมี key "topic" แต่มี key: ${keys === "" ? "ไม่มีเลย" : keys}`);
    }
    expectEqual(metadata.topic, note.topic, `metadata.topic ของ "${note.text}"`);
  }
}

exercise(1, "เก็บโน้ตลงตาราง pgvector", async () => {
  // ---------- 1) รายการว่าง: ต้องคืน 0 โดยไม่แตะ store (ถ้ายังเป็น stub จะได้ 📝) ----------
  const throwingStore = {
    addDocuments: () => {
      throw new Error("must not be called");
    },
  } as unknown as PGVectorStore;

  let emptyResult: unknown = undefined;
  try {
    emptyResult = await lesson.saveNotes(throwingStore, []);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    if (firstLine(error).includes("must not be called")) {
      fail("ส่ง notes ว่างเข้ามาแล้วโค้ดยังเรียก store: รายการว่างต้องคืน 0 กลับไปทันที");
    }
    fail(`ส่ง notes ว่างเข้ามาแล้วโค้ดพัง: ${firstLine(error)}`);
  }
  expectEqual(emptyResult, 0, "ค่าที่คืนเมื่อ notes ว่าง");

  // ---------- 2) store ปลอม: ตรวจจำนวนที่คืน รูปของ Document และจำนวนครั้งที่เรียก (ไม่แตะ API) ----------
  const fake = new FakeStore();
  const count = await lesson.saveNotes(fake as unknown as PGVectorStore, PAIR);

  if (fake.docs.length !== PAIR.length) {
    fail(`store ได้รับ ${fake.docs.length} เอกสารจาก ${PAIR.length} โน้ต: ต้อง await store.addDocuments(...) ให้เขียนเสร็จก่อนคืนจำนวน`);
  }
  if (fake.calls !== 1) {
    fail(`เรียก addDocuments ${fake.calls} ครั้งกับ ${PAIR.length} โน้ต: ต้องเรียกครั้งเดียวกับทั้งชุด`);
  }
  expectDocs(fake.docs, PAIR);
  if (count !== PAIR.length) {
    fail(`เพิ่ม ${PAIR.length} โน้ตแล้วคืน ${count}: จำนวนที่คืนต้องเท่ากับจำนวนเอกสารที่ส่งให้ store`);
  }

  // ---------- 3) รูปแบบของโค้ดในข้อ (ไม่แตะ API) ----------
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  const calls = source.match(/addDocuments/g)?.length ?? 0;
  if (calls !== 1) {
    fail(`ในข้อนี้ต้องมี addDocuments ครั้งเดียวกับทั้งชุด แต่พบ ${calls} ครั้ง`);
  }

  // ---------- 4) ฐานข้อมูลจริง: เก็บ 3 โน้ตลงตารางของบทนี้แล้วอ่านกลับ ----------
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

    const added = await lesson.saveNotes(store, NOTES);
    if (added !== NOTES.length) {
      fail(`เพิ่ม ${NOTES.length} โน้ตแล้วคืน ${added}: จำนวนที่คืนต้องเท่ากับจำนวนเอกสารที่ส่งให้ store`);
    }

    const result = await pool.query(`select content, metadata->>'topic' as topic from ${TABLE}`);
    const rows = result.rows as { content: string; topic: string | null }[];
    if (rows.length !== NOTES.length) {
      fail(`ตารางมี ${rows.length} แถวจาก ${NOTES.length} โน้ต: addDocuments ต้องเขียนเอกสารทุกอันลงตาราง`);
    }
    for (const note of NOTES) {
      const row = rows.find((item) => item.content === note.text);
      if (!row) {
        fail(`ในตารางไม่มีแถวที่ content เป็น "${note.text}": ข้อความที่เก็บต้องเป็นข้อความของโน้ต`);
      }
      expectEqual(row.topic, note.topic, `metadata->>'topic' ของ "${note.text}"`);
    }
  } finally {
    await pool.query(`drop table if exists ${TABLE}`).catch(() => {});
    if (store) await store.end().catch(() => {});
    await pool.end().catch(() => {});
  }
});
