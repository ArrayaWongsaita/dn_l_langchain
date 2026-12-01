// ตัวตรวจของบท 35: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { AIMessage, ToolMessage } from "@langchain/core/messages";
import { createAgent } from "langchain";
import {
  exercise,
  fail,
  readSource,
  exerciseSource,
  stripComments,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

/** เนื้อความของข้อความ: content เป็น string หรือ array ของส่วนข้อความก็ได้ */
function textOf(message: { content: unknown }): string {
  const content = message.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : String((part as { text?: unknown })?.text ?? "")))
      .join(" ");
  }
  return String(content ?? "");
}

function asMessage(value: unknown, label: string): AIMessage {
  if (!AIMessage.isInstance(value)) fail(`${label} ต้องเป็น AIMessage`);
  return value;
}

/** ตรวจสคริปต์ของ a กับ b จากข้อมูลอย่างเดียว ไม่เรียก API */
function expectScript(a: number, b: number): void {
  const value: unknown = lesson.makeScript(a, b);
  if (!Array.isArray(value)) {
    fail(`makeScript(${a}, ${b}) ต้องคืน array ของ AIMessage แต่ได้ ${typeof value}`);
  }
  if (value.length !== 2) {
    fail(`สคริปต์ของ ${a} กับ ${b} ต้องมี 2 ข้อความ (ขอเรียกเครื่องมือแล้วตอบ) แต่ได้ ${value.length}`);
  }

  const first = asMessage(value[0], "ข้อความแรกของสคริปต์");
  const second = asMessage(value[1], "ข้อความที่สองของสคริปต์");

  const calls = first.tool_calls ?? [];
  if (calls.length !== 1) {
    fail(`ข้อความแรกต้องมี tool_calls หนึ่งรายการ แต่ได้ ${calls.length}`);
  }
  const call = calls[0]!;
  if (call.name !== "add") {
    fail(`ชื่อเครื่องมือใน tool_calls ต้องเป็น "add" แต่ได้ "${String(call.name)}"`);
  }

  const args = (call.args ?? {}) as Record<string, unknown>;
  if (typeof args.a !== "number" || typeof args.b !== "number") {
    fail(`args ของ add ต้องมี a กับ b เป็นตัวเลข ไม่ใช่ ${JSON.stringify(args)}`);
  }
  if (args.a !== a || args.b !== b) {
    fail(`args ของ add ต้องเป็น a=${a} กับ b=${b} ตามที่ส่งเข้ามา แต่ได้ ${JSON.stringify(args)}`);
  }
  if (typeof call.id !== "string" || call.id.trim() === "") {
    fail("tool_calls ต้องมี id ที่ไม่ว่าง เพื่อให้ agent จับคู่ผลของเครื่องมือกับคำขอได้");
  }

  if ((second.tool_calls ?? []).length > 0) {
    fail("ข้อความที่สองต้องเป็นคำตอบปกติ ไม่มี tool_calls");
  }
  const answer = textOf(second);
  if (!answer.includes(String(a + b))) {
    fail(`คำตอบสุดท้ายต้องมีผลบวกของ ${a} กับ ${b} (${a + b}) แต่ได้ "${answer}"`);
  }
}

exercise(1, "เขียนสคริปต์คำตอบให้โมเดลปลอมเรียก add", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  lesson.makeScript(2, 3);

  // ---------- ตรวจสคริปต์จากข้อมูลอย่างเดียว ไม่เรียก API ----------
  expectScript(2, 3);
  expectScript(7, 8);

  // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/\btool_calls\s*:/.test(source)) {
    fail("ข้อความแรกของสคริปต์ต้องมี tool_calls ของการเรียก add");
  }

  // ---------- รัน agent กับโมเดลปลอม ไม่มีการเรียกเครือข่าย ----------
  const agent = createAgent({
    model: lesson.makeFakeModel(lesson.makeScript(12, 30)),
    tools: [lesson.addTool],
  });
  const result = await agent.invoke({
    messages: [{ role: "user", content: "12 บวก 30 ได้เท่าไร" }],
  });

  const messages = (result as { messages?: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    fail("agent.invoke(...) ต้องคืน object ที่มี messages อย่างน้อยหนึ่งข้อความ");
  }

  const last = messages[messages.length - 1];
  if (!AIMessage.isInstance(last)) {
    fail("ข้อความสุดท้ายของผลลัพธ์ต้องเป็น AIMessage");
  }
  const answer = textOf(last);
  if (!answer.includes("42")) {
    fail(`คำตอบสุดท้ายต้องมี 42 แต่ได้ "${answer}" — สคริปต์ต้องให้ agent เรียก add ด้วย 12 กับ 30 แล้วตอบด้วยผลบวก`);
  }

  const toolResults = messages.filter((message) => ToolMessage.isInstance(message)).map((message) => textOf(message));
  if (!toolResults.some((text) => text.includes("42"))) {
    fail("ไม่พบ ToolMessage ที่มีผลของ add (42) ใน trace: agent ต้องได้เรียก addTool ด้วย 12 กับ 30");
  }
});
