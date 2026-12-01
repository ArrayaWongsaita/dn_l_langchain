// ตัวตรวจของบท 30: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { AIMessage, HumanMessage } from "@langchain/core/messages";
import {
  exercise,
  expectString,
  fail,
  readSource,
  exerciseSource,
  stripComments,
  TodoError,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

type Captured = { input: unknown; config: unknown };

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : undefined;
}

/** agent ปลอม: ไม่เรียก API เก็บ input/config ที่ chat ส่งมา แล้วคืนคำตอบตายตัว */
function fakeAgent(reply: string, calls: Captured[]): ReturnType<typeof lesson.makeChatAgent> {
  return {
    invoke: async (input: unknown, config: unknown) => {
      calls.push({ input, config });
      const record = asRecord(input);
      const messages = Array.isArray(record?.messages) ? record.messages : [];
      const question = asRecord(messages[messages.length - 1]);
      const questionText = typeof question?.content === "string" ? question.content : "";
      return { messages: [new HumanMessage(questionText), new AIMessage(reply)] };
    },
  } as unknown as ReturnType<typeof lesson.makeChatAgent>;
}

/** ตรวจ config ที่ chat ส่งให้ agent.invoke */
function expectConfig(call: Captured, threadId: string): void {
  const config = asRecord(call.config);
  if (!config) {
    const input = asRecord(call.input);
    if (input && "configurable" in input) {
      fail("configurable ต้องเป็นอาร์กิวเมนต์ที่สองของ agent.invoke ไม่ใช่ใส่ไว้ใน input");
    }
    fail("ต้องส่ง config เป็นอาร์กิวเมนต์ที่สองของ agent.invoke เพื่อบอก thread");
  }
  const configurable = asRecord(config.configurable);
  if (!configurable) {
    fail("config ต้องมี configurable: { thread_id: ... }");
  }
  if (configurable.thread_id !== threadId) {
    if ("threadId" in configurable) {
      fail("ชื่อ key ต้องเป็น thread_id (มี _ คั่น) ไม่ใช่ threadId");
    }
    fail(`thread_id ต้องเป็น "${threadId}" ที่รับเข้ามา ไม่ใช่ค่าตายตัว`);
  }
}

exercise(1, "คุยกับ agent ใน thread เดิมให้จำบทสนทนา", async () => {
  // เรียกก่อนหนึ่งครั้งด้วย agent ปลอม: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่เรียก API
  const calls: Captured[] = [];
  const text = "สวัสดี";
  let answer: unknown;
  try {
    answer = await lesson.chat(fakeAgent("ตอบจาก agent ปลอม", calls), "thread-a", text);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    const reason = String((error as Error)?.message ?? error).split("\n")[0];
    if (/Cannot read (properties|property) of (undefined|null)/i.test(reason)) {
      fail("ต้อง await agent.invoke(...) ให้เสร็จก่อน แล้วจึงอ่าน messages จากผลลัพธ์");
    }
    fail(`chat ทำงานผิดพลาด: ${reason}`);
  }

  // ---------- ตรวจค่าที่ได้จาก agent ปลอม ไม่เรียก API ----------
  if (calls.length !== 1) {
    if (calls.length === 0) {
      fail("chat ต้องเรียก agent.invoke(...) บน agent ที่รับเข้ามา ไม่ใช่สร้าง agent ใหม่เอง");
    }
    fail("chat ต้องเรียก agent.invoke เพียงครั้งเดียวต่อหนึ่งข้อความ");
  }
  if (Array.isArray(answer)) {
    fail("chat ต้องคืนข้อความสุดท้ายเป็น string ไม่ใช่ messages ทั้งชุด");
  }
  expectString(answer, "ค่าที่ chat คืน");
  if (answer !== "ตอบจาก agent ปลอม") {
    if (answer === text) {
      fail("chat ต้องคืนคำตอบของ agent (ข้อความสุดท้าย) ไม่ใช่ข้อความแรกของผู้ใช้");
    }
    fail("chat ต้องคืนข้อความสุดท้ายของผลลัพธ์จาก agent");
  }

  const input = asRecord(calls[0].input);
  if (!input || !Array.isArray(input.messages)) {
    fail("ต้องส่ง input เป็น { messages: [...] } ให้ agent.invoke");
  }
  const last = asRecord(input.messages[(input.messages as unknown[]).length - 1]);
  if (!last || last.content !== text) {
    fail("ข้อความที่ส่งให้ agent ต้องเป็น text ที่รับเข้ามา");
  }
  expectConfig(calls[0], "thread-a");

  // เปลี่ยน thread: thread_id ต้องเปลี่ยนตามพารามิเตอร์ ไม่ใช่ค่าตายตัว
  const secondCalls: Captured[] = [];
  await lesson.chat(fakeAgent("ตอบอีกครั้ง", secondCalls), "thread-b", "อีกข้อความ");
  if (secondCalls.length !== 1) {
    fail("chat ต้องเรียก agent.invoke หนึ่งครั้งในทุก thread");
  }
  expectConfig(secondCalls[0], "thread-b");

  // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/\bagent\.invoke\s*\(/.test(source)) {
    fail("ต้องเรียก agent.invoke(...) ด้วย agent ที่รับเข้ามา");
  }
  if (!/\bawait\s+agent\s*\.\s*invoke\s*\(/.test(source)) {
    fail("ต้อง await agent.invoke(...) ก่อนนำผลไปอ่าน messages");
  }
  if (!/\bconfigurable\s*:/.test(source)) {
    fail("ต้องส่ง config ที่มี configurable เป็นอาร์กิวเมนต์ที่สองของ invoke");
  }
  if (!/\bthread_id\s*:/.test(source)) {
    fail("configurable ต้องใช้ key ชื่อ thread_id ตรงตัว");
  }
  if (!/\bthread_id\s*:\s*threadId\b/.test(source)) {
    fail("thread_id ต้องใช้ค่า threadId ที่รับเข้ามา ไม่ใช่ค่าตายตัว");
  }

  // ---------- ใช้ agent จริง: thread เดิมต้องจำ thread ใหม่ต้องไม่รู้จัก ----------
  const agent = lesson.makeChatAgent();
  const first = await lesson.chat(agent, "a", "ฉันชื่อมะลิ จำไว้");
  expectString(first, "คำตอบรอบแรก");

  const remembered = await lesson.chat(agent, "a", "ฉันชื่ออะไร");
  expectString(remembered, "คำตอบใน thread เดิม");
  if (!remembered.includes("มะลิ")) {
    fail("thread เดิมต้องจำได้ว่าผู้ใช้ชื่อมะลิ แต่คำตอบไม่ได้พูดถึงมะลิ");
  }

  const fresh = await lesson.chat(agent, "b", "ฉันชื่ออะไร");
  expectString(fresh, "คำตอบใน thread ใหม่");
  if (fresh.includes("มะลิ")) {
    fail("thread ใหม่ต้องเริ่มจากศูนย์และไม่รู้จักมะลิ แต่คำตอบกลับมีชื่อมะลิ");
  }
});
