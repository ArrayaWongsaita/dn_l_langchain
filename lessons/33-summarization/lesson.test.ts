// ตัวตรวจของบท 33: ผู้เรียนไม่ต้องแก้ไฟล์นี้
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

type StoredMessage = { content: unknown; additional_kwargs?: Record<string, unknown> };
type SummarizingAgent = {
  invoke(
    input: { messages: { role: string; content: string }[] },
    config: { configurable: { thread_id: string } },
  ): Promise<unknown>;
  getState(config: { configurable: { thread_id: string } }): Promise<{ values: { messages: StoredMessage[] } }>;
};

/** เรียกฟังก์ชันของผู้เรียนก่อน: stub (todo) ต้องไหลออกไปเป็น 📝 ไม่ใช่ ❌ */
function buildAgent(): ReturnType<typeof lesson.makeSummarizingAgent> {
  try {
    return lesson.makeSummarizingAgent();
  } catch (error) {
    if (error instanceof TodoError) throw error;
    const reason = String((error as Error)?.message ?? error).split("\n")[0];
    if (/Invalid summarization middleware options/i.test(reason)) {
      fail("summarizationMiddleware ยังขาด option ที่จำเป็น เช่น model ที่ใช้สรุป");
    }
    if (/filter is not a function|not iterable/i.test(reason)) {
      fail("middleware ของ createAgent ต้องเป็น array ที่มี summarizationMiddleware อยู่ข้างใน");
    }
    fail(`สร้าง agent ไม่สำเร็จ: ${reason}`);
  }
}

function messageText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : String((part as { text?: unknown })?.text ?? "")))
      .join(" ");
  }
  return String(content ?? "");
}

/** เนื้อในของ option ที่เป็น object เช่น trigger: { messages: 5 } */
function optionBlock(source: string, name: string): string | undefined {
  return source.match(new RegExp(`\\b${name}\\s*:\\s*\\{([^}]*)\\}`))?.[1];
}

/** เนื้อในวงเล็บของ summarizationMiddleware(...) เพื่อดูว่าส่ง option อะไรไปบ้าง */
function middlewareOptions(source: string): string {
  const start = source.indexOf("summarizationMiddleware(");
  const open = start < 0 ? -1 : source.indexOf("{", start);
  if (open < 0) return "";
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === "{") depth++;
    if (source[i] === "}") {
      depth--;
      if (depth === 0) return source.slice(open + 1, i);
    }
  }
  return source.slice(open + 1);
}

exercise(1, "สร้าง agent ที่ย่อประวัติเมื่อบทสนทนายาว", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่เรียก API
  const agent = buildAgent() as unknown as SummarizingAgent;

  // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/\bsummarizationMiddleware\s*\(/.test(source)) {
    fail("ต้องสร้าง middleware ด้วย summarizationMiddleware(...) จาก langchain");
  }
  if (!/\bmodel\s*[,}]/.test(middlewareOptions(source))) {
    fail("summarizationMiddleware ต้องได้ model ที่ใช้สรุปด้วย");
  }
  if (!/\bcheckpointer\s*[,:}]/.test(source)) {
    fail("agent ต้องได้ checkpointer ที่ให้มา เพื่อเก็บประวัติของ thread");
  }
  const trigger = optionBlock(source, "trigger");
  if (!trigger || !/\bmessages\s*:\s*5\b/.test(trigger)) {
    fail("trigger ต้องเริ่มย่อเมื่อประวัติมี 5 ข้อความ (มากกว่า 4)");
  }
  const keep = optionBlock(source, "keep");
  if (!keep || !/\bmessages\s*:\s*2\b/.test(keep)) {
    fail("keep ต้องเก็บข้อความล่าสุดไว้ 2 ข้อความ");
  }

  // ---------- ใช้ agent จริงหนึ่งกลุ่ม: 5 รอบใน thread เดียว ----------
  const thread = { configurable: { thread_id: "check-33" } };
  const turns = ["สวัสดี", "ฉันชื่อมะลิ", "วันนี้อากาศร้อนไหม", "ช่วยเล่าเรื่องสั้นๆ", "ขอบคุณ"];
  for (const text of turns) {
    await agent.invoke({ messages: [{ role: "user", content: text }] }, thread);
  }

  let messages: StoredMessage[] = [];
  try {
    const state = await agent.getState(thread);
    messages = state.values.messages;
  } catch (error) {
    const reason = String((error as Error)?.message ?? error).split("\n")[0];
    if (/checkpointer/i.test(reason)) {
      fail("agent ต้องมี checkpointer เพื่อเก็บประวัติของ thread จึงจะอ่าน state ได้");
    }
    fail(`อ่าน state ของ agent ไม่ได้: ${reason}`);
  }

  if (!Array.isArray(messages)) {
    fail("state ของ agent ต้องมี messages เป็น array");
  }

  const sent = turns.length * 2;
  if (messages.length >= sent) {
    fail(`หลังคุย ${turns.length} รอบ state ยังมี ${messages.length} ข้อความเท่ากับที่ส่งไป — middleware ยังไม่ย่อ ตรวจค่า trigger และ keep`);
  }

  const first = messages[0];
  const firstText = messageText(first?.content);
  const fromMiddleware = first?.additional_kwargs?.lc_source === "summarization";
  if (!fromMiddleware && !firstText.toLowerCase().includes("summary")) {
    fail("ข้อความแรกใน state ยังไม่ใช่บทสรุป — middleware ต้องแทนที่ข้อความเก่าด้วยบทสรุป");
  }
});
