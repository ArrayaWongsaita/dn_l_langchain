// ตัวตรวจของบท 17: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import {
  exercise,
  expectString,
  fail,
  readSource,
  exerciseSource,
  stripComments,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

type Values = { language: string; text: string };
type Chain = { invoke: (values: Values) => Promise<unknown> };

exercise(1, "ต่อ prompt, model และ parser เป็น chain", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const chain: unknown = lesson.makeChain();

  // ---------- ตรวจจากข้อมูลล้วน ไม่เรียก API ----------
  if (chain === null || typeof chain !== "object") {
    fail(`makeChain ต้องคืน chain (object ที่มี invoke) แต่ได้ ${chain === null ? "null" : typeof chain}`);
  }
  if (typeof (chain as { invoke?: unknown }).invoke !== "function") {
    fail("makeChain ต้องคืน chain ที่มีเมธอด invoke — ยังไม่ต้องเรียก invoke และอย่าคืน array หรือ Promise");
  }

  // ---------- ตรวจรูปแบบของโค้ดในข้อ ----------
  // exerciseSource เริ่มที่ข้อความในคอมเมนต์ จึงตัดบรรทัดแรกออกก่อน แล้วจึงตัดคอมเมนต์ที่เหลือ
  const block = exerciseSource(readSource(LESSON_FILE), 1);
  const firstLineEnd = block.indexOf("\n");
  const source = stripComments(firstLineEnd < 0 ? block : block.slice(firstLineEnd + 1));
  const pipeCount = source.match(/\.pipe\s*\(/g)?.length ?? 0;
  if (pipeCount < 2) {
    fail(`ต้องใช้ .pipe ต่อขั้นตอนอย่างน้อย 2 ครั้ง (prompt → model → parser) แต่พบ ${pipeCount} ครั้ง`);
  }
  if (!source.includes("StringOutputParser")) {
    fail("ต้องใช้ StringOutputParser เป็นขั้นสุดท้ายของ chain");
  }
  if (!/\bprompt\b/.test(source)) {
    fail("ต้องใช้ prompt ที่ให้มา ไม่ใช่สร้างแม่แบบใหม่");
  }
  if (!/\bmodel\b/.test(source)) {
    fail("ต้องใช้ model ที่ให้มา ไม่ใช่สร้างโมเดลใหม่");
  }
  if (/\binvoke\s*\(/.test(source)) {
    fail("makeChain ต้องคืน chain เฉยๆ ยังไม่ต้องเรียก invoke — ให้ผู้เรียกเป็นคนเรียก");
  }

  // ---------- ยิงจริงหนึ่งครั้ง: ปลายทางต้องเป็น string ----------
  const answer: unknown = await (chain as Chain).invoke({
    language: "อังกฤษ",
    text: "ฉันหิวข้าว",
  });
  if (typeof answer !== "string") {
    fail(`chain ต้องคืนข้อความ (string) เพราะขั้นสุดท้ายเป็น StringOutputParser แต่ได้ ${typeof answer}`);
  }
  expectString(answer, "คำตอบจาก chain");
});
