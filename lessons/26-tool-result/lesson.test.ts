// ตัวตรวจของบท 26: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { AIMessage, HumanMessage, ToolMessage } from "@langchain/core/messages";
import { exercise, expectString, fail, TodoError } from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

type Call = { id?: string; name: string; args: Record<string, unknown> };

/** ผลลัพธ์ต้องเป็น ToolMessage ที่ผูกกับคำขอและถือผลของเครื่องมือครบ */
function expectToolMessage(value: unknown, call: Call, result: string, label: string): void {
  if (!(value instanceof ToolMessage)) {
    fail(`${label}: ต้องคืน ToolMessage แต่ได้ ${value === undefined ? "undefined" : typeof value}`);
  }
  if (value.tool_call_id !== call.id) {
    fail(`${label}: tool_call_id ต้องเป็น id ของคำขอ ${JSON.stringify(call.id)} แต่ได้ ${JSON.stringify(value.tool_call_id)}`);
  }
  if (value.content !== result) {
    fail(`${label}: content ต้องเป็นผลของเครื่องมือ ${JSON.stringify(result)} ตรงตัว แต่ได้ ${JSON.stringify(value.content)}`);
  }
  if (value.name !== call.name) {
    fail(`${label}: name ต้องเป็นชื่อเครื่องมือ ${JSON.stringify(call.name)} แต่ได้ ${JSON.stringify(value.name)}`);
  }
}

/** คำขอที่ไม่มี id ต้องทำให้ฟังก์ชันโยน Error ไม่ใช่คืนข้อความที่ผูกไม่ได้ */
function expectThrowWithoutId(): void {
  try {
    lesson.makeToolMessage({ name: "add", args: { a: 1, b: 2 } }, "3");
  } catch (error) {
    if (error instanceof TodoError) throw error;
    if (error instanceof Error) return;
    fail("เมื่อคำขอไม่มี id ต้องโยน Error แต่สิ่งที่โยนออกมาไม่ใช่ Error");
  }
  fail("เมื่อคำขอไม่มี id ต้องโยน Error ออกมา ไม่ใช่คืน ToolMessage ที่ไม่มี id");
}

exercise(1, "ห่อผลของเครื่องมือเป็น ToolMessage ที่ผูกกับคำขอเดิม", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  lesson.makeToolMessage({ id: "call_a1", name: "add", args: { a: 1, b: 2 } }, "3");

  // ---------- ตรวจจากข้อมูลปลอมก่อน ไม่เรียก API ----------
  const addCall: Call = { id: "call_a1", name: "add", args: { a: 1, b: 2 } };
  expectToolMessage(lesson.makeToolMessage(addCall, "3"), addCall, "3", "คำขอของ add");

  const stockCall: Call = { id: "call_b2", name: "stock", args: { sku: "A-1" } };
  expectToolMessage(lesson.makeToolMessage(stockCall, "เหลือ 5 ชิ้น"), stockCall, "เหลือ 5 ชิ้น", "คำขอของ stock");

  expectThrowWithoutId();

  // ---------- เรียกโมเดลจริงหนึ่งครั้ง: ปิดวงจรด้วย makeToolMessage ----------
  const question = "12 บวก 30 ได้เท่าไร";
  const aiMessage = new AIMessage({
    content: "",
    tool_calls: [{ name: "add", args: { a: 12, b: 30 }, id: "call_26_live", type: "tool_call" }],
  });
  const call = lesson.pickCall(aiMessage);
  if (!call) {
    fail("อ่านคำขอจากข้อความไม่ได้: pickCall ต้องคืนคำขอแรกที่โมเดลสร้างไว้");
  }

  const result = await lesson.addTool.invoke(call.args);
  expectString(result, "ผลของ addTool");

  const toolMessage = lesson.makeToolMessage(call, result);
  if (!(toolMessage instanceof ToolMessage)) {
    fail("ผลของเครื่องมือที่ส่งกลับให้โมเดลต้องเป็น ToolMessage");
  }

  const final = await lesson.model.bindTools([lesson.addTool]).invoke([
    new HumanMessage(question),
    aiMessage,
    toolMessage,
  ]);
  const text = typeof final.content === "string" ? final.content : JSON.stringify(final.content);
  if (!text.includes("42")) {
    fail(`คำตอบสุดท้ายต้องบอกว่า 12 บวก 30 ได้ 42 แต่ได้: ${text.slice(0, 80)}`);
  }
});
