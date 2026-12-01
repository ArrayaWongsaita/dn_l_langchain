// ตัวตรวจของบท 47: ผู้เรียนไม่ต้องแก้ไฟล์นี้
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
const TABLE = "ch47_check";
const EMPTY_TABLE = "ch47_empty";

/** ห้าโน้ตในตาราง: สามอันเรื่องอาหาร ที่เหลือคนละเรื่อง ใช้ดูว่าคำถามเรื่องอาหารได้โน้ตอาหารก่อนจริง */
const FOOD = ["วิธีทำผัดกะเพราไข่ดาว", "สูตรต้มยำกุ้งน้ำข้น", "ส่วนผสมของแกงเขียวหวาน"];
const NOTES = [
  { text: FOOD[0], topic: "อาหาร" },
  { text: FOOD[1], topic: "อาหาร" },
  { text: FOOD[2], topic: "อาหาร" },
  { text: "วันนี้อากาศร้อนมาก ฝนไม่ตก", topic: "อากาศ" },
  { text: "บอลไทยเมื่อคืนเสมอกัน 1-1", topic: "กีฬา" },
];

/** store ปลอม: ไม่แตะฐานข้อมูลหรือ API คืนเอกสารสองอันให้ retriever และจดว่าถูกเรียกด้วยอะไร */
class FakeStore {
  options: unknown[] = [];
  questions: string[] = [];
  docs = [new Document({ pageContent: "ผัดไทยใส่ไข่" }), new Document({ pageContent: "ต้มยำกุ้ง" })];
  asRetriever(options?: unknown) {
    this.options.push(options);
    return {
      invoke: async (question: string) => {
        this.questions.push(question);
        return this.docs;
      },
    };
  }
  async similaritySearch(): Promise<Document[]> {
    throw new Error("บทนี้ต้องใช้ retriever ไม่ใช่เรียกเมธอดค้นของ store ตรงๆ");
  }
}

function firstLine(error: unknown): string {
  return String((error as Error)?.message ?? error).split("\n")[0];
}

/** k ที่ผู้เรียนส่งเข้า asRetriever: รับได้ทั้งแบบ number ตรงๆ และแบบ { k } */
function kOf(options: unknown): number | undefined {
  if (typeof options === "number") return options;
  if (options !== null && typeof options === "object" && "k" in options) return (options as { k?: number }).k;
  return undefined;
}

/** จำนวนผลที่ retriever ขอ ใช้ในข้อความบอกผู้เรียน */
function askedK(options: unknown): string {
  const k = kOf(options);
  return k === undefined ? "ไม่ได้ระบุจำนวนผลเลย" : `ขอผล ${k} อัน`;
}

/** ตรวจบริบทที่ได้จากสองเอกสาร: ข้อความเดียว เอกสารคั่นด้วยบรรทัดว่าง และคงลำดับที่ retriever คืนมา */
function expectContextOf(value: unknown, texts: string[]): void {
  if (Array.isArray(value)) fail("contextFor ต้องคืนข้อความก้อนเดียว ไม่ใช่ array ของข้อความ");
  if (typeof value !== "string") fail(`contextFor ต้องคืนข้อความ (string) แต่ได้ ${typeof value}`);
  if (value === texts.join(", ") || value === texts.join(",")) {
    fail('ต้องคั่นเอกสารด้วยบรรทัดว่าง ("\\n\\n") ไม่ใช่ comma');
  }
  if (value === texts.join("\n")) {
    fail('ต้องคั่นเอกสารด้วยบรรทัดว่าง ("\\n\\n") คือขึ้นบรรทัดใหม่สองครั้ง ไม่ใช่ครั้งเดียว');
  }
  const parts = value.split("\n\n");
  if (parts.length !== texts.length) {
    fail(`บริบทของ ${texts.length} เอกสารต้องแยกเป็น ${texts.length} ส่วนด้วยบรรทัดว่าง แต่ได้ ${parts.length} ส่วน: เอา pageContent ของแต่ละเอกสารมาเรียงต่อกัน`);
  }
  parts.forEach((part, index) => {
    if (part !== texts[index]) {
      fail(`ส่วนที่ ${index + 1} ของบริบทคือ ${JSON.stringify(part)} แต่ควรเป็น ${JSON.stringify(texts[index])}: ต้องคงลำดับที่ retriever คืนมาและไม่ตัดข้อความ`);
    }
  });
}

exercise(1, "ห่อการค้นเป็น retriever แล้วรวมผลค้นเป็นบริบท", async () => {
  // ---------- 1) เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ ----------
  const fake = new FakeStore();
  let made: unknown = undefined;
  try {
    made = lesson.makeRetriever(fake as unknown as PGVectorStore, 2);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    fail(`เรียก makeRetriever แล้วพัง: ${firstLine(error)}`);
  }
  if (typeof made !== "object" || made === null) {
    fail(`makeRetriever ต้องคืน retriever ที่ห่อ store ไว้ แต่ได้ ${made === null ? "null" : typeof made}`);
  }
  if (typeof (made as { invoke?: unknown }).invoke !== "function") {
    fail("makeRetriever ต้องคืน retriever ซึ่งเป็น runnable ที่มีเมธอด invoke ไว้เรียกด้วยคำถาม");
  }

  // ---------- 2) retriever ต้องมาจาก asRetriever ของ store และจำ k ที่รับมาไว้ ----------
  if (fake.options.length !== 1) {
    fail("makeRetriever ต้องสร้าง retriever จาก store ที่รับเข้ามาด้วยเมธอด asRetriever ของ store");
  }
  if (kOf(fake.options[0]) !== 2) {
    fail(`ส่ง k=2 เข้ามา แต่ retriever ${askedK(fake.options[0])}: ต้องส่ง k ที่รับเข้ามาตอนสร้าง retriever`);
  }

  // ---------- 3) เรียก retriever ด้วยคำถาม: ต้องได้เอกสารที่ store ให้มาทั้งหมด ----------
  const retriever = made as { invoke: (question: string) => Promise<Document[]> };
  const retrieved = await retriever.invoke("สูตรอาหาร");
  expectEqual(fake.questions[0], "สูตรอาหาร", "คำถามที่ส่งเข้า retriever");
  if (!Array.isArray(retrieved) || retrieved.length !== fake.docs.length) {
    fail("retriever ต้องคืนเอกสารที่ store ให้มาทั้งหมดเมื่อเรียกด้วยคำถาม");
  }

  // ---------- 4) contextFor: ใช้ retriever ตัวเดิมแล้วรวม pageContent ของทุกเอกสาร ----------
  let context: unknown = undefined;
  try {
    context = await lesson.contextFor(fake as unknown as PGVectorStore, "เมนูอาหาร", 2);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    const line = firstLine(error);
    if (line.includes("is not a function")) {
      fail(`เรียก contextFor แล้วพัง: ${line} — ต้อง await ผลจาก retriever ก่อนเอาเอกสารไปใช้`);
    }
    fail(`เรียก contextFor กับ store ปลอมแล้วพัง: ${line}`);
  }
  if (fake.options.length !== 2 || fake.questions.length !== 2) {
    fail("contextFor ต้องค้นด้วย retriever ที่สร้างจาก store ที่รับเข้ามา หนึ่งครั้งต่อการเรียกหนึ่งครั้ง");
  }
  expectEqual(fake.questions[1], "เมนูอาหาร", "คำถามที่ contextFor ส่งเข้า retriever");
  if (kOf(fake.options[1]) !== 2) {
    fail(`contextFor ได้ k=2 มา แต่ retriever ${askedK(fake.options[1])}: ต้องส่ง k ที่รับเข้ามาตอนสร้าง retriever`);
  }
  expectContextOf(context, ["ผัดไทยใส่ไข่", "ต้มยำกุ้ง"]);

  // ---------- 5) รูปแบบของโค้ดในข้อ (ไม่แตะ API) ----------
  const code = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/asRetriever\s*\(/.test(code)) {
    fail("ข้อนี้ต้องห่อ store ด้วยเมธอด asRetriever ของ store ไม่ใช่เรียก similaritySearch ตรงๆ หรือสร้าง runnable เอง");
  }

  // ---------- 6) ฐานข้อมูลจริง: เก็บโน้ตห้าอันแล้วเอาผลค้นมาเป็นบริบท ----------
  const pool = new Pool(lesson.connection);
  let store: PGVectorStore | undefined;
  let empty: PGVectorStore | undefined;
  try {
    try {
      await pool.query(`drop table if exists ${TABLE}`);
      await pool.query(`drop table if exists ${EMPTY_TABLE}`);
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

    const dbContext = await lesson.contextFor(store, "สูตรอาหาร", 2);
    if (typeof dbContext !== "string") fail(`contextFor ต้องคืนข้อความ (string) แต่ได้ ${typeof dbContext}`);
    const parts = dbContext.split("\n\n");
    if (parts.length !== 2) {
      fail(`ขอบริบท 2 เอกสารจากตารางที่มี ${NOTES.length} แถว แต่บริบทมี ${parts.length} ส่วน: ต้องเอา pageContent ของแต่ละเอกสารมาต่อกันโดยคั่นด้วยบรรทัดว่าง`);
    }
    if (!FOOD.includes(parts[0])) {
      fail(`เอกสารส่วนแรกของคำถามเรื่องอาหารคือ "${parts[0]}" ซึ่งไม่ใช่โน้ตเรื่องอาหาร: คำถามเรื่องอาหารต้องได้โน้ตเรื่องอาหารก่อน`);
    }

    const oneDoc = await lesson.contextFor(store, "สูตรอาหาร", 1);
    if (typeof oneDoc !== "string" || oneDoc.split("\n\n").length !== 1) {
      fail('ขอ k=1 ต้องได้บริบทของเอกสารเดียว ไม่มีบรรทัดว่าง ("\\n\\n") คั่นกลาง');
    }

    empty = await lesson.createStore(EMPTY_TABLE);
    const noRows = await lesson.contextFor(empty, "อากาศวันนี้", 2);
    if (noRows !== "") {
      fail(`ตารางที่ยังไม่มีแถวต้องได้บริบทเป็นข้อความว่าง ("") แต่ได้ ${JSON.stringify(noRows)}`);
    }
  } finally {
    await pool.query(`drop table if exists ${TABLE}`).catch(() => {});
    await pool.query(`drop table if exists ${EMPTY_TABLE}`).catch(() => {});
    if (store) await store.end().catch(() => {});
    if (empty) await empty.end().catch(() => {});
    await pool.end().catch(() => {});
  }
});
