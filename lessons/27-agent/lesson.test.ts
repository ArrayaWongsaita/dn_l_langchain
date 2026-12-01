// ตัวตรวจของบท 27: ผู้เรียนไม่ต้องแก้ไฟล์นี้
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

/** ข้อความสุดท้ายของผลจาก agent ต้องเป็นคำตอบที่อ่านได้ */
function lastContent(result: unknown): string {
  const messages = (result as { messages?: unknown } | null)?.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    fail("agent.invoke(...) ต้องคืน object ที่มี messages อย่างน้อยหนึ่งข้อความ");
  }
  const content = (messages[messages.length - 1] as { content?: unknown } | null)?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : String((part as { text?: unknown })?.text ?? "")))
      .join(" ");
  }
  return fail("ข้อความสุดท้ายของ agent ต้องมี content เป็นข้อความ");
}

exercise(1, "สร้าง agent ที่เลือกใช้เครื่องมือคูณเลขเอง", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  let agent: unknown;
  try {
    agent = lesson.makeAgent();
  } catch (error) {
    if (error instanceof TodoError) throw error;
    const reason = String((error as Error)?.message ?? error).split("\n")[0];
    if (/`?model`? option is required/i.test(reason)) {
      fail("createAgent ต้องได้ model: ส่ง model ที่ให้มาหรือชื่อโมเดลเข้าไป");
    }
    if (/not iterable/i.test(reason)) {
      fail("tools ต้องเป็น array ของเครื่องมือ เช่น [addTool, multiplyTool] ไม่ใช่เครื่องมือตัวเดียว");
    }
    fail(`makeAgent() สร้าง agent ไม่สำเร็จ: ${reason} — ตรวจว่า createAgent ได้ model และ tools เป็น array ครบ`);
  }

  // ---------- ตรวจรูปร่างของ agent ก่อน ไม่เรียก API ----------
  if (typeof agent !== "object" || agent === null || typeof (agent as { invoke?: unknown }).invoke !== "function") {
    fail("makeAgent() ต้องคืน agent จาก createAgent ที่มีเมธอด .invoke");
  }

  // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
  const block = exerciseSource(readSource(LESSON_FILE), 1);
  const firstLineEnd = block.indexOf("\n");
  const source = stripComments(firstLineEnd < 0 ? block : block.slice(firstLineEnd + 1));

  if (!/\bcreateAgent\s*\(/.test(source)) {
    fail('ต้องสร้าง agent ด้วย createAgent({ ... }) จาก "langchain" ไม่ใช่เขียน object เอง');
  }
  if (!/name\s*:\s*["'`]multiply["'`]/.test(source)) {
    fail('เครื่องมือคูณต้องมี name เป็น "multiply" (ชื่อนี้คือชื่อที่โมเดลใช้เรียกเครื่องมือ)');
  }
  if (!/\bsystemPrompt\s*:/.test(source)) {
    fail("createAgent ต้องได้ systemPrompt ที่สั่งให้ใช้เครื่องมือคำนวณ");
  }
  const tools = source.match(/tools\s*:\s*\[([\s\S]*?)\]/);
  if (!tools) {
    fail("createAgent ต้องได้ tools เป็น array ที่มี addTool กับ multiplyTool");
  }
  if (!/\baddTool\b/.test(tools[1])) {
    fail("tools ต้องมี addTool ที่ให้มาด้วย");
  }
  if (!/\bmultiplyTool\b/.test(tools[1])) {
    fail("tools ต้องมี multiplyTool ที่สร้างในข้อนี้ด้วย");
  }

  // ---------- เรียกเครื่องมือคูณโดยตรง ตรวจผลก่อน ไม่เรียก API ----------
  const toolList = (agent as { options?: { tools?: unknown } }).options?.tools;
  if (Array.isArray(toolList)) {
    const multiply = (toolList as { name?: unknown; invoke?: (args: unknown) => Promise<unknown> }[]).find(
      (item) => item.name === "multiply",
    );
    if (!multiply) {
      fail('ไม่พบเครื่องมือชื่อ "multiply" ใน tools ของ agent');
    }
    if (typeof multiply.invoke !== "function") {
      fail("multiplyTool ต้องเป็นผลของ tool(...) ที่มีเมธอด .invoke");
    }
    const product = await multiply.invoke({ a: 7, b: 6 });
    if (String(product) !== "42") {
      fail(`multiply.invoke({ a: 7, b: 6 }) ต้องคืน 42 แต่ได้ ${String(product)}: ตรวจการคูณ a กับ b`);
    }
    const other = await multiply.invoke({ a: 3, b: 4 });
    if (String(other) !== "12") {
      fail(`multiply.invoke({ a: 3, b: 4 }) ต้องคืน 12 แต่ได้ ${String(other)}: ต้องคูณค่าที่รับเข้ามา ไม่ใช่ตอบค่าตายตัว`);
    }
  }

  // ---------- เรียกจริงหนึ่งครั้ง: agent ต้องตอบผลคูณ 42 ----------
  const result = await (agent as { invoke: (input: unknown) => Promise<unknown> }).invoke({
    messages: [{ role: "user", content: "7 คูณ 6 ได้เท่าไร" }],
  });
  const answer = lastContent(result);
  if (!answer.includes("42")) {
    fail(`คำตอบสุดท้ายต้องบอกว่า 7 คูณ 6 ได้ 42 แต่ได้: ${answer.slice(0, 80)}`);
  }
});
