// ตัวตรวจของบท 24: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import {
  exercise,
  fail,
  readSource,
  exerciseSource,
  stripComments,
  TodoError,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

type FieldSchema = { def?: { type?: unknown }; description?: unknown };
type ToolLike = {
  name: unknown;
  description: unknown;
  schema?: { def?: { type?: unknown }; shape?: Record<string, FieldSchema> };
  invoke: (args: unknown) => Promise<unknown>;
};

/** addTool ต้องเป็น tool จริง ไม่ใช่ฟังก์ชันธรรมดาหรือค่าอื่น */
function asTool(value: unknown): ToolLike {
  if (typeof value !== "object" || value === null || Array.isArray(value) || typeof (value as ToolLike).invoke !== "function") {
    fail('addTool ต้องเป็นผลของ tool(...) จาก "@langchain/core/tools" ไม่ใช่ฟังก์ชันธรรมดา: ต้องมีเมธอด .invoke');
  }
  return value as ToolLike;
}

/** ผลของ invoke ต้องเป็นผลรวมที่ถูก (รับได้ทั้งข้อความและตัวเลข เพราะ tool ส่งค่าที่ serialize ได้) */
function expectSum(value: unknown, expected: string, call: string): void {
  if ((typeof value === "string" || typeof value === "number") && String(value) === expected) return;
  fail(`addTool.invoke({ ${call} }) ต้องคืนผลรวม ${expected} แต่ได้ ${String(value)}: ตรวจการบวก a กับ b`);
}

exercise(1, "นิยามเครื่องมือบวกเลขสองจำนวน", async () => {
  const addTool = asTool(lesson.addTool);

  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  let first: unknown;
  let firstError: unknown;
  try {
    first = await addTool.invoke({ a: 2, b: 3 });
  } catch (error) {
    if (error instanceof TodoError) throw error;
    firstError = error;
  }

  // ---------- ตรวจค่าที่ได้ โดยไม่เรียก API ----------
  if (addTool.name !== "add") {
    fail(`ชื่อเครื่องมือต้องเป็น "add" แต่ได้ ${String(addTool.name)}`);
  }
  if (typeof addTool.description !== "string" || addTool.description.trim() === "") {
    fail("description ต้องเป็นข้อความที่บอกว่าเครื่องมือทำอะไร และห้ามว่าง");
  }

  const shape = addTool.schema?.shape;
  if (!shape || addTool.schema?.def?.type !== "object") {
    fail("schema ของ addTool ต้องเป็น z.object ที่มี field a กับ b");
  }
  const keys = Object.keys(shape).sort();
  if (keys.length !== 2 || keys[0] !== "a" || keys[1] !== "b") {
    fail(`schema ต้องมี field a กับ b เท่านั้น แต่ได้ ${keys.length > 0 ? keys.join(", ") : "ไม่มี field"}`);
  }
  for (const field of ["a", "b"]) {
    if (shape[field]?.def?.type !== "number") {
      fail(`field ${field} ต้องเป็น z.number() ไม่ใช่ ${String(shape[field]?.def?.type ?? "ค่าอื่น")}`);
    }
    const description = shape[field]?.description;
    if (typeof description !== "string" || description.trim() === "") {
      fail(`field ${field} ยังไม่มีคำอธิบาย: เติม .describe("...") ให้ทุก field`);
    }
  }

  if (firstError) {
    const reason = String((firstError as Error)?.message ?? firstError).split("\n")[0];
    fail(`addTool.invoke({ a: 2, b: 3 }) ทำงานไม่สำเร็จ: ${reason}`);
  }
  expectSum(first, "5", "a: 2, b: 3");
  expectSum(await addTool.invoke({ a: 10, b: -4 }), "6", "a: 10, b: -4");

  // schema ต้องกันค่าที่ผิดชนิดและค่าที่ขาดหาย ไม่ใช่ปล่อยให้ฟังก์ชันได้ค่าแปลกๆ ไป
  for (const bad of [{ a: "x", b: 1 }, { a: 2 }]) {
    let rejected = false;
    try {
      await addTool.invoke(bad);
    } catch {
      rejected = true;
    }
    if (!rejected) {
      fail(`schema ต้องปฏิเสธ ${JSON.stringify(bad)}: a กับ b ต้องเป็น number และต้องส่งมาครบทั้งคู่`);
    }
  }

  // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
  const block = exerciseSource(readSource(LESSON_FILE), 1);
  const firstLineEnd = block.indexOf("\n");
  const source = stripComments(firstLineEnd < 0 ? block : block.slice(firstLineEnd + 1));
  if (!/\btool\s*\(/.test(source)) {
    fail('ต้องสร้าง addTool ด้วย tool(...) จาก "@langchain/core/tools" ไม่ใช่เขียน object เอง');
  }
});
