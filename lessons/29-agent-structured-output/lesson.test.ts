// ตัวตรวจของบท 29: ผู้เรียนไม่ต้องแก้ไฟล์นี้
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

type AgentLike = {
  invoke: (input: unknown) => Promise<unknown>;
  options?: { tools?: unknown; responseFormat?: unknown };
};

type ParseResult = { success: boolean; data?: Record<string, unknown> };

/** เรียก makeCalcAgent ก่อน: ถ้ายังเป็น stub ให้ TodoError ผ่านไปเป็น 📝 */
function agentOrFail(): AgentLike {
  let value: unknown;
  try {
    value = lesson.makeCalcAgent();
  } catch (error) {
    if (error instanceof TodoError) throw error;
    const reason = String((error as Error)?.message ?? error).split("\n")[0];
    if (/`?model`? option is required/i.test(reason)) {
      fail("createAgent ต้องได้ model: ส่ง model ที่ให้มาหรือชื่อโมเดลเข้าไป");
    }
    if (/not iterable/i.test(reason)) {
      fail("tools ต้องเป็น array ของเครื่องมือ เช่น [addTool] ไม่ใช่เครื่องมือตัวเดียว");
    }
    fail(`makeCalcAgent() สร้าง agent ไม่สำเร็จ: ${reason} — ตรวจว่า createAgent ได้ model, tools และ responseFormat ครบ`);
  }

  if (typeof value !== "object" || value === null || typeof (value as { invoke?: unknown }).invoke !== "function") {
    fail("makeCalcAgent() ต้องคืน agent จาก createAgent ที่มีเมธอด .invoke");
  }
  return value as AgentLike;
}

exercise(1, "สร้าง agent ที่ตอบผลบวกเป็น object ตาม schema", async () => {
  // เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const agent = agentOrFail();

  // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
  // exerciseSource เริ่มกลางบรรทัดคอมเมนต์ของโจทย์ จึงตัดบรรทัดแรกออกก่อน แล้วจึงตัดคอมเมนต์ที่เหลือ
  const block = exerciseSource(readSource(LESSON_FILE), 1);
  const firstLineEnd = block.indexOf("\n");
  const source = stripComments(firstLineEnd < 0 ? block : block.slice(firstLineEnd + 1));

  const agentCall = source.search(/\bcreateAgent\s*\(/);
  if (agentCall < 0) {
    fail('ต้องสร้าง agent ด้วย createAgent({ ... }) จาก "langchain" ไม่ใช่เขียน object เอง');
  }
  if (!/\bresponseFormat\s*:/.test(source.slice(agentCall))) {
    fail("ต้องส่ง responseFormat เข้า createAgent โดยตรง (ชื่อ key ต้องเป็น responseFormat ตัว F ใหญ่ และไม่ใช่ส่งให้โมเดล) พร้อม schema ที่มี field expression กับ result");
  }
  if (!/\bz\s*\.\s*object\s*\(/.test(source)) {
    fail("schema ของ responseFormat ต้องสร้างด้วย z.object({ ... })");
  }
  if ((source.match(/\.describe\s*\(/g) ?? []).length < 2) {
    fail("ต้องอธิบาย field ทั้ง expression และ result ด้วย .describe(...)");
  }

  // ---------- ตรวจเครื่องมือกับ schema จาก agent ตรงๆ ไม่เรียก API ----------
  const tools = agent.options?.tools;
  if (!Array.isArray(tools)) {
    fail("agent ต้องได้ tools เป็น array ที่มี addTool");
  }
  if (!tools.some((item) => (item as { name?: unknown } | null)?.name === "add")) {
    fail('ไม่พบเครื่องมือชื่อ "add" ใน tools ของ agent: ต้องส่ง addTool เข้าไปด้วย');
  }

  const format = agent.options?.responseFormat;
  if (Array.isArray(format)) {
    fail("responseFormat ต้องเป็น schema object ก้อนเดียว ไม่ใช่ array ของ schema");
  }
  if (format !== null && typeof format === "object" && typeof (format as { safeParse?: unknown }).safeParse === "function") {
    const parse = (value: unknown): ParseResult =>
      (format as { safeParse: (input: unknown) => ParseResult }).safeParse(value);

    const good = parse({ expression: "5 บวก 8", result: 13 });
    if (!good.success || !good.data) {
      fail('schema ต้องรับ object ที่มี field "expression" เป็น string กับ "result" เป็น number');
    }
    if (typeof good.data.expression !== "string") {
      fail('schema ต้องมี field "expression" เป็นข้อความ (z.string())');
    }
    if (typeof good.data.result !== "number") {
      fail('schema ต้องมี field "result" เป็นตัวเลข (z.number())');
    }
    if (parse({ expression: "5 บวก 8", result: "13" }).success) {
      fail('field "result" ต้องเป็นตัวเลข ไม่ใช่ข้อความ');
    }
    if (parse({ expression: 5, result: 13 }).success) {
      fail('field "expression" ต้องเป็นข้อความ ไม่ใช่ตัวเลข');
    }
    if (parse({}).success) {
      fail('ทั้ง "expression" กับ "result" ต้องเป็น field บังคับ ไม่ใส่ค่า default');
    }
  }

  // ---------- เรียกจริงหนึ่งครั้ง ----------
  const result = await agent.invoke({
    messages: [{ role: "user", content: "5 บวก 8 ได้เท่าไร" }],
  });

  const structured = (result as { structuredResponse?: unknown } | null)?.structuredResponse;
  if (typeof structured !== "object" || structured === null || Array.isArray(structured)) {
    const got = structured === null ? "null" : Array.isArray(structured) ? "array" : typeof structured;
    fail(`structuredResponse ต้องเป็น object ตาม schema ที่ตั้งใน responseFormat แต่ได้ ${got}`);
  }

  const answer = structured as Record<string, unknown>;
  if (answer.result !== 13) {
    fail(`structuredResponse.result ต้องเป็นเลข 13 จาก 5 + 8 แต่ได้ ${JSON.stringify(answer.result)}`);
  }
  if (typeof answer.expression !== "string") {
    fail(`structuredResponse.expression ต้องเป็นข้อความ แต่ได้ ${typeof answer.expression}`);
  }
});
