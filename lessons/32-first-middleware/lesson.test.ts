// ตัวตรวจของบท 32: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { AIMessage } from "@langchain/core/messages";
import { createAgent } from "langchain";
import type { AnyAgentMiddleware } from "langchain";
import {
  exercise,
  expectEqual,
  fail,
  readSource,
  exerciseSource,
  stripComments,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

type Counter = { middleware: AnyAgentMiddleware; count: () => number };

/** ตรวจรูปร่างของผลจาก makeCounter() แล้วคืนออกมาแบบมีชนิด */
function asCounter(value: unknown, label: string): Counter {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(`${label} ต้องเป็น object ที่มี middleware กับ count`);
  }
  const record = value as Record<string, unknown>;
  if (!("count" in record)) {
    fail(`${label} ต้องมี count ด้วย ไม่ใช่มีแค่ middleware`);
  }
  if (typeof record.count !== "function") {
    fail("count ต้องเป็นฟังก์ชันที่อ่านจำนวนครั้งปัจจุบันได้ (เรียก count()) ไม่ใช่ค่าตัวเลข");
  }
  const middleware = record.middleware as { name?: unknown; beforeModel?: unknown } | undefined;
  if (typeof middleware !== "object" || middleware === null) {
    fail("middleware ต้องเป็นผลของ createMiddleware({ ... })");
  }
  if (typeof middleware.name !== "string" || middleware.name.trim() === "") {
    fail("middleware ต้องมี name ที่ไม่ว่าง เพราะ createMiddleware ต้องได้ชื่อของ middleware");
  }
  if (middleware.beforeModel === undefined) {
    fail("middleware ต้องมี hook beforeModel ซึ่งถูกรันก่อนโมเดลทุกครั้ง");
  }
  return record as unknown as Counter;
}

exercise(1, "นับจำนวนครั้งที่โมเดลถูกเรียกด้วย middleware", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const made = lesson.makeCounter() as unknown;
  asCounter(made, "ผลของ makeCounter()");

  // ---------- ตรวจค่าตั้งต้นและความเป็นอิสระของตัวนับ ไม่เรียก API ----------
  const first = asCounter(lesson.makeCounter() as unknown, "ตัวนับตัวแรก");
  const second = asCounter(lesson.makeCounter() as unknown, "ตัวนับตัวที่สอง");
  expectEqual(first.count(), 0, "count() ของตัวนับใหม่ (ยังไม่มีการเรียกโมเดล)");
  expectEqual(second.count(), 0, "count() ของตัวนับอีกตัว (ยังไม่มีการเรียกโมเดล)");

  // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/\bcreateMiddleware\s*\(/.test(source)) {
    fail("ต้องสร้าง middleware ด้วย createMiddleware({ ... }) จาก langchain");
  }
  if (!/\bbeforeModel\s*:/.test(source)) {
    fail("ต้องนับใน hook beforeModel ที่รันก่อนโมเดลทุกครั้ง");
  }

  // ---------- เรียกจริงหนึ่งครั้ง: agent ต้องเรียกโมเดลสองรอบ ----------
  const agent = createAgent({
    model: lesson.model,
    tools: [lesson.addTool],
    middleware: [first.middleware],
  });
  const result = await agent.invoke({
    messages: [{ role: "user", content: "12 บวก 30" }],
  });

  const messages = (result as { messages?: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    fail("agent.invoke(...) ต้องคืน object ที่มี messages อย่างน้อยหนึ่งข้อความ");
  }
  const modelCalls = messages.filter((message) => AIMessage.isInstance(message)).length;

  const counted = first.count();
  if (counted < 2) {
    fail(
      `หลัง agent เรียกโมเดลอย่างน้อย 2 ครั้ง (ขอเครื่องมือแล้วตอบ) count() ต้องได้อย่างน้อย 2 แต่ได้ ${counted} — beforeModel ถูกเรียกทุกครั้งที่โมเดลจะถูกเรียก ให้นับหนึ่งครั้งต่อการเรียก`,
    );
  }
  if (counted !== modelCalls) {
    fail(
      `count() ต้องเท่ากับจำนวนครั้งที่โมเดลถูกเรียกจริง (ผลลัพธ์มีข้อความของโมเดล ${modelCalls} ข้อความ) แต่ได้ ${counted} — นับหนึ่งครั้งต่อการเรียกหนึ่งครั้ง`,
    );
  }

  const untouched = second.count();
  if (untouched !== 0) {
    fail(
      `ตัวนับสองตัวต้องแยกจากกัน: ใช้ตัวแรกไปแล้วแต่อีกตัวยังไม่ได้ใช้ ควรได้ 0 แต่ได้ ${untouched} — อย่าเก็บตัวนับไว้ระดับโมดูล`,
    );
  }
});
