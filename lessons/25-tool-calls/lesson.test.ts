// ตัวตรวจของบท 25: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { AIMessage } from "@langchain/core/messages";
import { exercise, fail, TodoError } from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

/** ข้อความปลอมสำหรับตรวจ: มีคำขอเรียกเครื่องมือตามที่กำหนด ไม่ต้องเรียก API */
function fake(calls: { name: string; args: Record<string, unknown>; id: string }[]): AIMessage {
  return new AIMessage({
    content: "",
    tool_calls: calls.map((call) => ({ ...call, type: "tool_call" as const })),
  });
}

/** ผลลัพธ์ต้องเป็น object ที่มีแค่ name กับ args และค่าต้องตรงกับที่กำหนด */
function expectCall(actual: unknown, name: string, args: Record<string, unknown>, label: string): void {
  if (actual === undefined) {
    fail(`${label}: ต้องคืน object ของคำขอแรก แต่ได้ undefined`);
  }
  if (typeof actual !== "object" || actual === null || Array.isArray(actual)) {
    fail(`${label}: ต้องคืน object ที่มี name กับ args แต่ได้ ${Array.isArray(actual) ? "array" : typeof actual}`);
  }
  const call = actual as Record<string, unknown>;
  const keys = Object.keys(call).sort();
  if (keys.length !== 2 || keys[0] !== "args" || keys[1] !== "name") {
    fail(`${label}: ต้องมี name กับ args ครบทั้งคู่และไม่มี field อื่น แต่ได้ field ${keys.length > 0 ? keys.join(", ") : "ว่าง"}`);
  }
  if (call.name !== name) {
    fail(`${label}: name ต้องเป็น "${name}" แต่ได้ ${JSON.stringify(call.name)}`);
  }
  const got = call.args;
  if (typeof got !== "object" || got === null || Array.isArray(got)) {
    fail(`${label}: args ต้องเป็น object ไม่ใช่ ${Array.isArray(got) ? "array" : typeof got}`);
  }
  const values = got as Record<string, unknown>;
  const gotKeys = Object.keys(values).sort();
  const wantKeys = Object.keys(args).sort();
  if (gotKeys.join(",") !== wantKeys.join(",")) {
    fail(`${label}: args ต้องมี field ${wantKeys.join(", ")} แต่ได้ ${gotKeys.length > 0 ? gotKeys.join(", ") : "ว่าง"}`);
  }
  for (const key of wantKeys) {
    if (JSON.stringify(values[key]) !== JSON.stringify(args[key])) {
      fail(`${label}: args.${key} ต้องเป็น ${JSON.stringify(args[key])} แต่ได้ ${JSON.stringify(values[key])}`);
    }
  }
}

/** เมื่อโมเดลไม่ได้ขอเรียกเครื่องมือ ต้องได้ undefined เท่านั้น */
function expectNoCall(actual: unknown, label: string): void {
  if (actual !== undefined) {
    fail(`${label}: เมื่อไม่มีคำขอ ต้องคืน undefined แต่ได้ ${JSON.stringify(actual)}`);
  }
}

/** เรียกเมื่อข้อความไม่มีคำขอ: ต้องคืน undefined ไม่ใช่ throw */
function noCall(message: AIMessage, label: string): unknown {
  try {
    return lesson.firstToolCall(message);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    fail(`${label}: เมื่อไม่มีคำขอ ต้องคืน undefined ไม่ใช่ทำให้โปรแกรมพัง`);
  }
}

exercise(1, "อ่านคำขอเรียกเครื่องมืออันแรกจากข้อความ", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const call = lesson.firstToolCall(fake([{ name: "add", args: { a: 1, b: 2 }, id: "c1" }]));

  // ---------- ตรวจจากข้อมูลปลอมก่อน ไม่เรียก API ----------
  expectCall(call, "add", { a: 1, b: 2 }, "คำขอเดียว");

  const twoCalls = fake([
    { name: "add", args: { a: 7, b: 8 }, id: "c1" },
    { name: "search", args: { query: "แมว" }, id: "c2" },
  ]);
  expectCall(lesson.firstToolCall(twoCalls), "add", { a: 7, b: 8 }, "สองคำขอ");

  const noCalls = new AIMessage({ content: "12 บวก 30 ได้ 42" });
  noCalls.tool_calls = undefined;
  expectNoCall(noCall(noCalls, "ข้อความที่ไม่มี tool_calls"), "ข้อความที่ไม่มี tool_calls");
  expectNoCall(noCall(new AIMessage({ content: "", tool_calls: [] }), "tool_calls ว่าง"), "tool_calls ว่าง");

  // ---------- เรียกโมเดลจริงหนึ่งครั้ง ----------
  const reply = await lesson.model.bindTools([lesson.addTool]).invoke("12 บวก 30 ได้เท่าไร");
  if (!reply.tool_calls?.length) {
    fail("โมเดลไม่ได้ขอเรียกเครื่องมือจากคำถามนี้: ลองรันตัวอย่างด้านบนอีกครั้ง (อาจเป็นข้อจำกัดชั่วคราวของโมเดล)");
  }
  const live = lesson.firstToolCall(reply);
  if (!live) {
    fail("โมเดลขอเรียกเครื่องมือแล้ว แต่ firstToolCall คืน undefined: ต้องอ่าน tool_calls จากข้อความ");
  }
  if (live.name !== "add") {
    fail(`คำขอแรกต้องเป็นเครื่องมือ "add" แต่ได้ "${live.name}"`);
  }
  const numbers = Object.values(live.args)
    .filter((value): value is number => typeof value === "number")
    .sort((a, b) => a - b);
  if (numbers.length !== 2 || numbers[0] !== 12 || numbers[1] !== 30) {
    fail(`args ของ add ต้องมีเลข 12 กับ 30 แต่ได้ ${JSON.stringify(live.args)}`);
  }
});
