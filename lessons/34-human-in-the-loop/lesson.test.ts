// ตัวตรวจของบท 34: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { createAgent, humanInTheLoopMiddleware } from "langchain";
import { exercise, expectEqual, fail, TodoError } from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

/** ผลลัพธ์ที่หยุดรออนุมัติ: รูปร่างเดียวกับที่ humanInTheLoopMiddleware คืนจริง */
function awaitingApproval(toolName: string): unknown {
  return {
    messages: [
      { role: "user", content: "ลบไฟล์ a.txt" },
      { role: "assistant", content: "", tool_calls: [{ name: toolName, args: { name: "a.txt" } }] },
    ],
    __interrupt__: [
      {
        id: "int-1",
        value: {
          actionRequests: [{ name: toolName, args: { name: "a.txt" } }],
          reviewConfigs: [{ actionName: toolName, allowedDecisions: ["approve", "edit", "reject", "respond"] }],
        },
      },
    ],
  };
}

/** เรียกฟังก์ชันของผู้เรียนกับผลที่เตรียมไว้ แล้วคืนค่าที่ได้ (stub ไหลออกไปเป็น 📝) */
function ask(result: unknown, label: string): string | undefined {
  let value: unknown = undefined;
  try {
    value = lesson.pendingToolName(result);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    const reason = String((error as Error)?.message ?? error).split("\n")[0];
    fail(`${label}: อ่านค่าไม่ได้ (${reason}) — ต้องอ่าน __interrupt__ อย่างปลอดภัย และคืน undefined เมื่อผลไม่ได้หยุดรออนุมัติ`);
  }
  if (value !== undefined && typeof value !== "string") {
    fail(`${label}: ต้องคืนชื่อเครื่องมือเป็นข้อความ ไม่ใช่ ${Array.isArray(value) ? "array" : typeof value}`);
  }
  return value;
}

exercise(1, "อ่านชื่อเครื่องมือที่รออนุมัติจากผลของ agent", async () => {
  // ---------- ตรวจจากข้อมูลปลอม ไม่เรียก API ----------
  const first = ask(awaitingApproval("delete_file"), "ผลที่หยุดรอ delete_file");
  if (first === undefined) {
    fail("ยังอ่านชื่อเครื่องมือไม่ได้: ไล่ path จาก __interrupt__ ลงไปจนถึงรายการเครื่องมือที่ค้างอยู่ (ดู JSON ที่ตัวอย่างพิมพ์ออกมา)");
  }
  if (first === "a.txt") {
    fail("ต้องคืนชื่อเครื่องมือ (delete_file) ไม่ใช่ชื่อไฟล์ใน args");
  }
  expectEqual(first, "delete_file", "ชื่อเครื่องมือที่รออนุมัติ");

  const other = ask(awaitingApproval("send_email"), "ผลที่หยุดรอ send_email");
  if (other === "delete_file") {
    fail("ต้องอ่านชื่อเครื่องมือจากผลลัพธ์ ไม่ใช่ตอบ delete_file ตายตัว");
  }
  expectEqual(other, "send_email", "ชื่อเครื่องมือที่รออนุมัติ");

  const normal = ask({ messages: [] }, "ผลที่ไม่ได้หยุดรออนุมัติ");
  if (normal !== undefined) {
    fail(`ผลที่ไม่มี __interrupt__ ต้องคืน undefined แต่ได้ ${JSON.stringify(normal)}`);
  }
  const empty = ask({ __interrupt__: [] }, "ผลที่มี __interrupt__ ว่าง");
  if (empty !== undefined) {
    fail("เมื่อ __interrupt__ ว่าง ไม่มีเครื่องมือค้างรออนุมัติ ต้องคืน undefined");
  }

  // ---------- ใช้ agent จริงหนึ่งครั้ง: ต้องหยุดที่ delete_file ----------
  const agent = createAgent({
    model: lesson.model,
    tools: [lesson.deleteFileTool],
    checkpointer: lesson.checkpointer,
    systemPrompt: "ต้องเรียกเครื่องมือ delete_file ทุกครั้งที่ผู้ใช้ขอให้ลบไฟล์ ห้ามตอบเอง",
    middleware: [humanInTheLoopMiddleware({ interruptOn: { delete_file: true } })],
  });
  const result: unknown = await agent.invoke(
    { messages: [{ role: "user", content: "ลบไฟล์ a.txt" }] },
    { configurable: { thread_id: "check-34" } },
  );
  if (typeof result !== "object" || result === null || !("__interrupt__" in result)) {
    fail("รอบนี้ agent ไม่ได้หยุดรออนุมัติ (โมเดลอาจไม่ได้เรียก delete_file) ลองรัน `pnpm lesson 34` อีกครั้ง");
  }
  const pending = ask(result, "ผลจริงจาก agent");
  if (pending === "a.txt") {
    fail("ต้องคืนชื่อเครื่องมือ (delete_file) ไม่ใช่ชื่อไฟล์ใน args");
  }
  expectEqual(pending, "delete_file", "ชื่อเครื่องมือที่รออนุมัติจากผลจริง");
});
