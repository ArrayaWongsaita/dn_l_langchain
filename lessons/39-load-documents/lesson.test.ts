// ตัวตรวจของบท 39: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Document } from "@langchain/core/documents";
import {
  exercise,
  exerciseSource,
  fail,
  readSource,
  stripComments,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = join(import.meta.dirname, "lesson.ts");
const DOCS_DIR = join(import.meta.dirname, "docs");

/** สร้างโฟลเดอร์ชั่วคราวให้ตรวจ แล้วลบทิ้งเสมอ แม้การตรวจจะไม่ผ่าน */
async function withTempDir(run: (dir: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "lesson39-"));
  try {
    await run(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** ตรวจว่าเป็น array ของ Document จริง ไม่ใช่ object ธรรมดาที่หน้าตาเหมือนกัน */
function asDocuments(value: unknown, what: string): Document[] {
  if (!Array.isArray(value)) {
    fail(`${what} ต้องคืน array ของ Document แต่ได้ ${typeof value}`);
  }
  for (const [index, item] of value.entries()) {
    if (!(item instanceof Document)) {
      fail(`${what} รายการที่ ${index + 1} ไม่ใช่ Document: ต้องสร้างด้วย new Document({ pageContent, metadata })`);
    }
  }
  return value;
}

/** ตรวจจำนวน ลำดับ เนื้อหา และ metadata.source ของเอกสารในโฟลเดอร์หนึ่ง */
async function expectFolder(value: unknown, dir: string, names: string[], what: string): Promise<void> {
  const docs = asDocuments(value, what);
  if (docs.length !== names.length) {
    fail(`${what} ต้องได้ ${names.length} เอกสาร แต่ได้ ${docs.length}: ต้องอ่านทุกไฟล์ .txt และไม่เอาอย่างอื่น`);
  }

  const sources = docs.map((doc) => doc.metadata?.source);
  if (sources.some((source) => typeof source !== "string")) {
    fail(`${what}: ทุกเอกสารต้องมี metadata.source เป็นชื่อไฟล์ (string)`);
  }
  const got = sources.join(", ");
  if (got !== names.join(", ")) {
    fail(`${what} ต้องเรียง metadata.source เป็น ${names.join(", ")} แต่ได้ ${got}`);
  }

  for (const [index, name] of names.entries()) {
    const doc = docs[index];
    if (typeof doc.pageContent !== "string") {
      fail(`${what} เอกสาร ${name} ต้องมี pageContent เป็นข้อความ (string) แต่ได้ ${typeof doc.pageContent}`);
    }
    const expected = await readFile(join(dir, name), "utf8");
    if (doc.pageContent !== expected) {
      fail(`${what} เอกสาร ${name} ต้องมี pageContent ตรงกับข้อความทั้งไฟล์`);
    }
  }
}

exercise(1, "โหลดไฟล์ .txt ทั้งโฟลเดอร์เป็น Document", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const loaded = await lesson.loadFolder(DOCS_DIR);

  // ---------- ตรวจจากไฟล์จริงใน docs/: ครบ 3 ไฟล์ เรียงชื่อ และเนื้อหาตรง ----------
  const names = ["expense-policy.txt", "leave-policy.txt", "remote-work.txt"];
  await expectFolder(loaded, DOCS_DIR, names, "โฟลเดอร์ docs");

  // ---------- ตรวจจากโฟลเดอร์ชั่วคราว: เอาเฉพาะ .txt และเรียงชื่อ (สร้าง b ก่อน a) ----------
  await withTempDir(async (dir) => {
    await writeFile(join(dir, "b.txt"), "ไฟล์ b\n", "utf8");
    await writeFile(join(dir, "a.txt"), "ไฟล์ a\n", "utf8");
    await writeFile(join(dir, "note.md"), "# ไม่ใช่ .txt\n", "utf8");
    await expectFolder(await lesson.loadFolder(dir), dir, ["a.txt", "b.txt"], "โฟลเดอร์ชั่วคราว");
  });

  // ---------- โฟลเดอร์ว่างต้องได้ array ว่าง ไม่ใช่ error ----------
  await withTempDir(async (dir) => {
    const empty = await lesson.loadFolder(dir);
    if (!Array.isArray(empty) || empty.length !== 0) {
      const got = Array.isArray(empty) ? `${empty.length} เอกสาร` : typeof empty;
      fail(`โฟลเดอร์ว่างต้องได้ array ว่าง แต่ได้ ${got}`);
    }
  });

  // ---------- ตรวจรูปแบบจาก source: ต้องเรียงรายชื่อไฟล์ก่อนโหลด ----------
  // ลำดับจาก readdir ของบางเครื่องอาจเรียงมาให้แล้ว แต่โค้ดต้องเรียงเองให้ผลเหมือนกันทุกเครื่อง
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/\.(sort|toSorted)\s*\(/.test(source)) {
    fail("ต้องเรียงชื่อไฟล์ก่อนโหลด: เรียก .sort() หรือ .toSorted() ที่รายชื่อไฟล์ ไม่ใช่ปล่อยตามลำดับที่ readdir คืนมา");
  }

  // ---------- ตรวจรูปแบบจาก source: ต้องอ่านไฟล์เป็นข้อความ ไม่ใช่ Buffer ----------
  const readsText = /\butf-?8\b|\bTextLoader\b|\bDirectoryLoader\b|\bTextDecoder\b|\.toString\s*\(/.test(source);
  if (!readsText) {
    fail("ต้องอ่านไฟล์เป็นข้อความด้วย utf8 (หรือใช้ loader/TextDecoder) ก่อนใส่ pageContent ไม่ใช่ส่ง Buffer ทั้งก้อน");
  }
});
