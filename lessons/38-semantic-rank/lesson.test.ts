// ตัวตรวจของบท 38: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { exercise, fail } from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

type Row = { id: string; score: number };

/** สร้างเอกสารปลอมสำหรับตรวจ โดยไม่เรียก API */
function makeDoc(id: string, vector: number[]): lesson.Doc {
  return { id, text: `เอกสาร ${id}`, vector };
}

/** ตรวจหนึ่งรายการ: ต้องเป็น object ที่มี id เป็นข้อความและ score เป็นตัวเลข */
function rowOf(value: unknown, label: string): Row {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(`${label} ต้องเป็น object ที่มี id กับ score`);
  }
  const item = value as Record<string, unknown>;
  if (typeof item.id !== "string") {
    fail(`${label} ต้องมี id เป็นข้อความ (string)`);
  }
  if (typeof item.score !== "number" || !Number.isFinite(item.score)) {
    if ("text" in item || "vector" in item) {
      fail(`${label} เป็นเอกสารทั้งก้อน: ต้องคืนเฉพาะ id กับ score`);
    }
    fail(`${label} ต้องมี score เป็นตัวเลข`);
  }
  return { id: item.id, score: item.score };
}

/** ตรวจทั้งรายการ: จำนวน รูปร่าง และลำดับ id */
function expectRanking(value: unknown, expected: string[], what: string): Row[] {
  if (!Array.isArray(value)) {
    fail(`${what} ต้องคืน array แต่ได้ ${typeof value}`);
  }
  if (value.length !== expected.length) {
    fail(`${what} ต้องได้ ${expected.length} รายการ แต่ได้ ${value.length}`);
  }
  const rows = value.map((item, index) => rowOf(item, `${what} รายการที่ ${index + 1}`));
  const got = rows.map((row) => row.id).join(",");
  if (got !== expected.join(",")) {
    fail(`${what} ต้องเรียงเป็น ${expected.join(", ")} แต่ได้ ${got}: ให้คะแนนด้วย cosineSimilarity แล้วเรียงจากมากไปน้อย`);
  }
  return rows;
}

/** ตรวจว่า score อยู่ในช่วงของ cosine similarity */
function expectCosineScore(rows: Row[], what: string): void {
  for (const row of rows) {
    if (row.score < -1 || row.score > 1) {
      fail(`${what}: score ของ ${row.id} เป็น ${row.score} ต้องอยู่ระหว่าง -1 ถึง 1 (cosine similarity)`);
    }
  }
}

exercise(1, "จัดอันดับเอกสารที่ใกล้คำถามที่สุด", async () => {
  // ข้อมูลปลอม 2 มิติ: c ยาวกว่า a กับ b เลยได้ dot มากกว่า แต่ cosine ของ c ต่ำกว่า a
  const docs = [makeDoc("a", [1, 0]), makeDoc("b", [0, 1]), makeDoc("c", [1, 1])];
  const queryVector = [1, 0.1];
  const orderBefore = docs.map((doc) => doc.id).join(",");

  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const two = lesson.topK(queryVector, docs, 2);

  // ---------- ตรวจจากข้อมูลที่เขียนมือ ไม่เรียก API ----------
  expectRanking(two, ["a", "c"], "สองอันดับแรก");
  const all = expectRanking(lesson.topK(queryVector, docs, 10), ["a", "c", "b"], "k มากกว่าจำนวนเอกสาร");
  expectCosineScore(all, "เอกสารทั้งสาม");
  if (!(all[0].score > all[1].score && all[1].score > all[2].score)) {
    fail("score ต้องเรียงจากมากไปน้อยตามลำดับที่คืน");
  }
  const none = lesson.topK(queryVector, docs, 0);
  if (!Array.isArray(none) || none.length !== 0) {
    const got = Array.isArray(none) ? `array ${none.length} รายการ` : typeof none;
    fail(`k = 0 ต้องได้ array ว่าง แต่ได้ ${got}`);
  }
  const orderAfter = docs.map((doc) => doc.id).join(",");
  if (orderAfter !== orderBefore) {
    fail(`ห้ามแก้ docs ที่รับเข้ามา: ลำดับเดิมคือ ${orderBefore} แต่หลังเรียกกลายเป็น ${orderAfter}`);
  }

  // ---------- ยิงจริงหนึ่งกลุ่ม: คำถามเรื่องต้มยำต้องเจอโน้ตต้มยำก่อน ----------
  const notes = [
    "วิธีทำไข่เจียวให้ฟู กรอบนอกนุ่มใน",
    "พยากรณ์อากาศพรุ่งนี้ ฝนตกตอนบ่าย",
    "ผลบอลเมื่อคืน ทีมเจ้าบ้านชนะ 2-1",
    "ต้มยำกุ้งใส่ตะไคร้และข่า",
  ];
  const embedded = await lesson.embedDocs(notes);
  if (embedded.length !== notes.length) {
    fail(`embedDocs ต้องคืน ${notes.length} เอกสาร แต่ได้ ${embedded.length}`);
  }
  const noteQuery = await lesson.makeEmbeddings().embedQuery("สูตรอาหารไทยรสเปรี้ยวเผ็ด");
  const best = expectRanking(lesson.topK(noteQuery, embedded, 1), [embedded[3].id], "เอกสารที่ใกล้คำถามที่สุด");
  expectCosineScore(best, "เอกสารที่ใกล้คำถามที่สุด");
});
