// ตัวตรวจของบท 28: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { AIMessage, HumanMessage, ToolMessage } from "@langchain/core/messages";
import type { BaseMessage } from "@langchain/core/messages";
import { exercise, fail, TodoError } from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

/** คำขอเรียกเครื่องมือหนึ่งอัน ในรูปแบบที่ AIMessage เก็บ */
function call(name: string, id: string): { name: string; args: Record<string, unknown>; id: string; type: "tool_call" } {
  return { name, args: {}, id, type: "tool_call" };
}

/** ข้อความของโมเดลที่ขอเรียกเครื่องมือตามชื่อที่ให้ เรียงตามลำดับ */
function aiWith(...names: string[]): AIMessage {
  return new AIMessage({
    content: "",
    tool_calls: names.map((name, index) => call(name, `call_${name}_${index}`)),
  });
}

/** เรียก toolsUsed แล้วเปลี่ยน error ที่ไม่ใช่ TodoError เป็นข้อความไทยที่บอกสาเหตุ */
function namesOf(messages: BaseMessage[], label: string): unknown {
  try {
    return lesson.toolsUsed(messages);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    const reason = String((error as Error)?.message ?? error).split("\n")[0];
    fail(`${label}: อ่าน messages ไม่สำเร็จ (${reason}) — ข้อความที่ไม่ได้เรียกเครื่องมือต้องไม่ทำให้ฟังก์ชันพัง`);
  }
}

/** เทียบรายชื่อทีละตัว เพื่อบอกว่าผิดที่ตำแหน่งไหน */
function expectNames(actual: unknown, expected: string[], label: string): void {
  if (!Array.isArray(actual)) {
    fail(`${label}: ต้องคืน array ของชื่อเครื่องมือ แต่ได้ ${actual === null ? "null" : typeof actual}`);
  }
  if (actual.length !== expected.length) {
    const wanted = expected.length === 0 ? "0 ชื่อ" : `${expected.length} ชื่อ (${expected.join(", ")})`;
    fail(`${label}: ต้องได้ ${wanted} แต่ได้ ${actual.length} ชื่อ`);
  }
  for (let i = 0; i < expected.length; i++) {
    if (typeof actual[i] !== "string") {
      fail(`${label}: ชื่อเครื่องมือตัวที่ ${i + 1} ต้องเป็น string แต่ได้ ${Array.isArray(actual[i]) ? "array" : typeof actual[i]}`);
    }
    if (actual[i] !== expected[i]) {
      fail(`${label}: ตัวที่ ${i + 1} ต้องเป็น "${expected[i]}" แต่ได้ "${actual[i]}"`);
    }
  }
}

exercise(1, "อ่านชื่อเครื่องมือที่ agent ขอเรียกจาก trace", async () => {
  // ---------- ตรวจจาก trace ที่เขียนมือก่อน ไม่เรียก API ----------
  const addTrace: BaseMessage[] = [
    new HumanMessage("12 บวก 30 ได้เท่าไร"),
    aiWith("add"),
    new ToolMessage({ content: "42", tool_call_id: "call_add_0", name: "add" }),
    new AIMessage("12 บวก 30 ได้ 42"),
  ];
  expectNames(namesOf(addTrace, "trace ปกติ"), ["add"], "trace ปกติ");

  const twoAiTrace: BaseMessage[] = [
    new HumanMessage("ช่วยคิดเลขสองขั้น"),
    aiWith("add"),
    new ToolMessage({ content: "42", tool_call_id: "call_add_0", name: "add" }),
    aiWith("multiply"),
    new ToolMessage({ content: "84", tool_call_id: "call_multiply_0", name: "multiply" }),
    new AIMessage("ได้ 84"),
  ];
  expectNames(
    namesOf(twoAiTrace, "trace ที่มีสองข้อความของโมเดล"),
    ["add", "multiply"],
    "trace ที่มีสองข้อความของโมเดล",
  );

  const twoCallsTrace: BaseMessage[] = [
    new HumanMessage("คูณก่อนแล้วบวก"),
    aiWith("multiply", "add"),
    new AIMessage("เรียบร้อย"),
  ];
  expectNames(
    namesOf(twoCallsTrace, "trace ที่ขอสองเครื่องมือในข้อความเดียว"),
    ["multiply", "add"],
    "trace ที่ขอสองเครื่องมือในข้อความเดียว",
  );

  const noToolTrace: BaseMessage[] = [new HumanMessage("สวัสดี"), new AIMessage("สวัสดีครับ")];
  expectNames(namesOf(noToolTrace, "trace ที่ไม่ได้ใช้เครื่องมือ"), [], "trace ที่ไม่ได้ใช้เครื่องมือ");

  const duplicateTrace: BaseMessage[] = [
    new HumanMessage("บวกสองครั้ง"),
    aiWith("add", "add"),
    new AIMessage("เสร็จแล้ว"),
  ];
  expectNames(
    namesOf(duplicateTrace, "trace ที่ขอเครื่องมือชื่อเดิมสองครั้ง"),
    ["add", "add"],
    "trace ที่ขอเครื่องมือชื่อเดิมสองครั้ง",
  );

  const toolOnlyTrace: BaseMessage[] = [
    new HumanMessage("ถามต่อ"),
    new ToolMessage({ content: "42", tool_call_id: "call_x", name: "add" }),
    new AIMessage("ตอบแล้ว"),
  ];
  expectNames(namesOf(toolOnlyTrace, "trace ที่มีแต่ผลของเครื่องมือ"), [], "trace ที่มีแต่ผลของเครื่องมือ");

  // ---------- เรียก agent จริงหนึ่งครั้ง ----------
  const result = await lesson.agent.invoke({
    messages: [{ role: "user", content: "12 บวก 30 ได้เท่าไร" }],
  });
  const names = namesOf(result.messages, "trace จาก agent จริง");
  if (!Array.isArray(names) || !names.includes("add")) {
    fail(`agent ต้องเรียกเครื่องมือ add อย่างน้อยหนึ่งครั้ง แต่ toolsUsed คืน ${JSON.stringify(names)}`);
  }
});
