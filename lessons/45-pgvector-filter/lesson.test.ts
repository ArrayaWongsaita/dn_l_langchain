// ตัวตรวจของบท 45: ผู้เรียนไม่ต้องแก้ไฟล์นี้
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
const TABLE = "ch45_check";

/** หกโน้ต หัวละสองอัน: เรื่องอาหาร อากาศ กีฬา */
const FOOD = ["ข้าวผัดกะเพราไข่ดาวจานใหญ่", "ต้มยำกุ้งน้ำข้นรสจัด"];
const WEATHER = ["ฝนตกหนักตอนเย็นวันนี้", "พรุ่งนี้แดดออกทั้งวัน อากาศร้อน"];
const SPORT = ["บอลไทยชนะเมื่อคืน 2-1", "นักวิ่งไทยได้เหรียญทอง"];
const NOTES = [
  { text: FOOD[0], topic: "food" },
  { text: WEATHER[0], topic: "weather" },
  { text: SPORT[0], topic: "sport" },
  { text: FOOD[1], topic: "food" },
  { text: WEATHER[1], topic: "weather" },
  { text: SPORT[1], topic: "sport" },
];

/**
 * store ปลอม: ไม่แตะฐานข้อมูลหรือ API แต่ทำงานเหมือน store จริงในเรื่องที่บทนี้สอน
 * คือกรองตาม metadata ก่อน แล้วค่อยตัดเหลือ k อัน และจดไว้ว่าโค้ดของผู้เรียนส่ง query / k / filter อะไรเข้ามา
 */
class FakeStore {
  calls: { query: unknown; k: unknown; filter: unknown }[] = [];
  private docs = NOTES.map((note) => new Document({ pageContent: note.text, metadata: { topic: note.topic } }));

  async similaritySearch(query: string, k?: number, filter?: unknown): Promise<Document[]> {
    this.calls.push({ query, k, filter });
    const topic = typeof filter === "object" && filter !== null ? (filter as Record<string, unknown>).topic : undefined;
    const matched = typeof topic === "string" ? this.docs.filter((doc) => doc.metadata.topic === topic) : this.docs.slice();
    return typeof k === "number" ? matched.slice(0, Math.max(0, k)) : matched;
  }
}

function firstLine(error: unknown): string {
  return String((error as Error)?.message ?? error).split("\n")[0];
}

/** เรียก searchInTopic กับ store ปลอม: stub (todo) ต้องผ่านไปเป็น 📝 ไม่ใช่ ❌ */
async function callFake(store: FakeStore, query: string, topic: string, k: number): Promise<unknown> {
  try {
    return await lesson.searchInTopic(store as unknown as PGVectorStore, query, topic, k);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    fail(`เรียก searchInTopic กับ store ปลอมแล้วพัง: ${firstLine(error)} — บทนี้ค้นด้วย similaritySearch และต้อง await ผลของ store ก่อนเอาไปใช้ต่อ`);
  }
}

/** เงื่อนไขที่ส่งให้ store ต้องบอกหัวข้อที่ขอ ไม่ใช่ปล่อยให้กรองเองทีหลัง */
function expectFilter(filter: unknown, wants: string): void {
  if (filter === undefined || filter === null) {
    fail(`ไม่ได้ส่งเงื่อนไข metadata ให้ store เลย: โค้ดดึงผลทั้งหมดมากรองเอง แต่บทนี้ให้ store กรองให้ โดยส่ง topic "${wants}" ไปด้วย`);
  }
  if (typeof filter !== "object" || Array.isArray(filter)) {
    fail(`ส่งเงื่อนไขให้ store เป็นค่าชนิด ${Array.isArray(filter) ? "array" : typeof filter}: เงื่อนไข metadata เป็น object ที่มี key ตามชื่อที่เก็บไว้`);
  }
  const keys = Object.keys(filter as Record<string, unknown>);
  if (!keys.includes("topic")) {
    fail(`เงื่อนไขที่ส่งให้ store ต้องมี key "topic" ตามที่ saveNotes เก็บไว้ใน metadata แต่ได้ key ${keys.join(", ") || "(ไม่มี)"}`);
  }
  if (keys.length > 1) {
    fail(`เงื่อนไขที่ส่งให้ store มี key เกินมา (${keys.join(", ")}): บทนี้กรองด้วย topic อย่างเดียว`);
  }
  const value = (filter as Record<string, unknown>).topic;
  if (value !== wants) {
    fail(`เงื่อนไขที่ส่งให้ store คือ topic = ${JSON.stringify(value)} แต่ topic ที่รับเข้ามาคือ "${wants}"`);
  }
}

/** ผลลัพธ์ต้องเป็น array ของข้อความ และมีแต่ข้อความของโน้ตในหัวข้อที่ขอ */
function expectTexts(value: unknown, expected: string[], label: string): void {
  if (!Array.isArray(value)) fail(`${label} ต้องเป็น array ของข้อความ แต่ได้ ${typeof value}`);
  value.forEach((item, index) => {
    if (typeof item !== "string") {
      const shape = typeof item === "object" && item !== null ? "Document" : typeof item;
      fail(`${label}: ผลอันที่ ${index + 1} เป็น ${shape} ต้องคืนแค่ pageContent ของเอกสาร`);
    }
  });
  const got = [...(value as string[])].sort();
  const want = [...expected].sort();
  if (got.length !== want.length || got.some((text, index) => text !== want[index])) {
    fail(`${label}: ได้ ${JSON.stringify(got)} แต่ต้องได้ ${JSON.stringify(want)}`);
  }
}

exercise(1, "ค้นเฉพาะโน้ตในหัวข้อที่กำหนด", async () => {
  // ---------- 1) store ปลอม: ตรวจว่าโค้ดให้ store กรอง และส่ง query / k ต่อจริง (ถ้ายังเป็น stub จะได้ 📝) ----------
  const fake = new FakeStore();
  const weather = await callFake(fake, "วันนี้ควรกินอะไร", "weather", 2);
  expectEqual(fake.calls.length, 1, "จำนวนครั้งที่เรียก store");
  if (fake.calls[0].query !== "วันนี้ควรกินอะไร") {
    fail(`ส่ง query "วันนี้ควรกินอะไร" เข้ามา แต่โค้ดส่ง ${JSON.stringify(fake.calls[0].query)} ให้ store`);
  }
  if (fake.calls[0].k !== 2) {
    fail(`ส่ง k=2 เข้ามา แต่โค้ดส่ง k=${JSON.stringify(fake.calls[0].k)} ให้ store: k ต้องมาจากที่รับเข้ามา`);
  }
  expectFilter(fake.calls[0].filter, "weather");
  expectTexts(weather, WEATHER, "คำตอบของหัวข้อ weather");

  // หัวข้ออื่นก็ต้องได้โน้ตของหัวข้อนั้น: จับค่าที่เขียนตายตัวไว้
  const sportFake = new FakeStore();
  const sport = await callFake(sportFake, "ผลบอลเมื่อคืน", "sport", 1);
  expectFilter(sportFake.calls[0]?.filter, "sport");
  expectTexts(sport, [SPORT[0]], "คำตอบของหัวข้อ sport เมื่อขอ k=1");

  // หัวข้อที่ไม่มีโน้ตเลย: ต้องได้ array ว่าง ไม่ใช่ทั้งตาราง
  const emptyFake = new FakeStore();
  const none = await callFake(emptyFake, "ข่าวการเมือง", "politics", 2);
  expectTexts(none, [], "คำตอบเมื่อไม่มีโน้ตในหัวข้อนั้น");

  // ---------- 2) รูปแบบของโค้ดในข้อ (ไม่แตะ API) ----------
  const code = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/similaritySearch\s*\(/.test(code)) {
    fail("บทนี้ต้องค้นด้วยเมธอด similaritySearch ของ store");
  }
  if (/\.filter\s*\(/.test(code)) {
    fail("ห้ามเอา .filter( มากรองผลใน JavaScript: ต้องส่งเงื่อนไข metadata ให้ store กรองตั้งแต่ค้น");
  }

  // ---------- 3) ฐานข้อมูลจริง: เก็บหกโน้ตแล้วค้นเฉพาะหัวข้อ ----------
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

    const inWeather = await lesson.searchInTopic(store, "วันนี้ควรกินอะไร", "weather", 2);
    expectTexts(inWeather, WEATHER, "ผลการค้นในตารางจริงด้วย topic weather");

    const inNothing = await lesson.searchInTopic(store, "วันนี้ควรกินอะไร", "politics", 2);
    if (!Array.isArray(inNothing) || inNothing.length !== 0) {
      fail(`หัวข้อที่ไม่มีโน้ตต้องได้ array ว่าง แต่ได้ ${JSON.stringify(inNothing)}: เงื่อนไขต้องกรองแถวออกจริง`);
    }

    const onlyOne = await lesson.searchInTopic(store, "วันนี้ควรกินอะไร", "weather", 1);
    if (!Array.isArray(onlyOne) || onlyOne.length !== 1) {
      const got = Array.isArray(onlyOne) ? `${onlyOne.length} ข้อความ` : typeof onlyOne;
      fail(`ขอ k=1 ในหัวข้อ weather ต้องได้ 1 ข้อความ แต่ได้ ${got}: k คือจำนวนผลสูงสุดที่ขอ`);
    }
    if (!WEATHER.includes(onlyOne[0])) {
      fail(`ผลอันเดียวที่ได้คือ "${onlyOne[0]}" ซึ่งไม่ใช่โน้ตในหัวข้อ weather: ต้องมาจากหัวข้อที่ขอเท่านั้น`);
    }
  } finally {
    await pool.query(`drop table if exists ${TABLE}`).catch(() => {});
    if (store) await store.end().catch(() => {});
    await pool.end().catch(() => {});
  }
});
