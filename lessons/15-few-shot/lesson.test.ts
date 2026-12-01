// ตัวตรวจของบท 15: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import {
  AIMessage,
  HumanMessage,
  SystemMessage,
  type BaseMessage,
} from "@langchain/core/messages";
import {
  exercise,
  expectString,
  fail,
  readSource,
  exerciseSource,
  stripComments,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

type Example = { input: string; output: string };

const PAIRS: Example[] = [
  { input: "สินค้าดีมาก ประทับใจ", output: "positive" },
  { input: "ของเสีย ใช้ไม่ได้เลย", output: "negative" },
];

/** ข้อความ system: คำสั่งของเรา ต้องเป็น SystemMessage จริง */
function asSystem(value: unknown, label: string): SystemMessage {
  if (value instanceof SystemMessage) return value;
  if (value instanceof HumanMessage) fail(`${label} ต้องเป็น SystemMessage (คำสั่ง) แต่ได้ HumanMessage`);
  if (value instanceof AIMessage) fail(`${label} ต้องเป็น SystemMessage (คำสั่ง) แต่ได้ AIMessage`);
  if (typeof value === "string") fail(`${label} ต้องเป็น SystemMessage ไม่ใช่ string: สร้างด้วย new SystemMessage(...)`);
  fail(`${label} ต้องเป็น SystemMessage สร้างด้วย new SystemMessage(...)`);
}

/** คำถามของคน ต้องเป็น HumanMessage จริง ไม่ใช่ string หรือ object ธรรมดา */
function asHuman(value: unknown, label: string): HumanMessage {
  if (value instanceof HumanMessage) return value;
  if (value instanceof AIMessage) fail(`${label} ต้องเป็น HumanMessage (คำถาม) แต่ได้ AIMessage (คำตอบ)`);
  if (typeof value === "string") fail(`${label} ต้องเป็น HumanMessage ไม่ใช่ string: สร้างด้วย new HumanMessage(...)`);
  fail(`${label} ต้องเป็น HumanMessage สร้างด้วย new HumanMessage(...)`);
}

/** คำตอบตัวอย่าง ต้องเป็น AIMessage จริง */
function asAi(value: unknown, label: string): AIMessage {
  if (value instanceof AIMessage) return value;
  if (value instanceof HumanMessage) fail(`${label} ต้องเป็น AIMessage (คำตอบ) แต่ได้ HumanMessage (คำถาม)`);
  if (typeof value === "string") fail(`${label} ต้องเป็น AIMessage ไม่ใช่ string: สร้างด้วย new AIMessage(...)`);
  fail(`${label} ต้องเป็น AIMessage สร้างด้วย new AIMessage(...)`);
}

/** เรียก buildFewShot หนึ่งครั้ง ตรวจจำนวนข้อความและการแก้ array เดิม แล้วคืนผล */
function build(examples: Example[], input: string, label: string): BaseMessage[] {
  const before = examples.map((example) => `${example.input}/${example.output}`).join("|");
  const messages: unknown = lesson.buildFewShot(examples, input);
  const after = examples.map((example) => `${example.input}/${example.output}`).join("|");
  if (after !== before) {
    fail(`${label}: แก้ array examples ที่รับเข้ามา ต้องสร้าง array ใหม่โดยไม่แตะของเดิม`);
  }
  if (!Array.isArray(messages)) fail(`${label}: ต้องคืน array ของข้อความ แต่ได้ ${typeof messages}`);

  const expectedLength = examples.length * 2 + 2;
  if (messages.length !== expectedLength) {
    fail(
      `${label}: examples ${examples.length} คู่ต้องได้ ${expectedLength} ข้อความ (system 1 + ตัวอย่าง ${examples.length * 2} + คำถาม 1) แต่ได้ ${messages.length}`,
    );
  }
  return messages;
}

/** ตรวจรูปร่างทั้งชุด: system, คู่ตัวอย่างเรียงตามลำดับ, แล้วปิดท้ายด้วยคำถามจริง */
function expectMessages(examples: Example[], input: string, label: string): void {
  const messages = build(examples, input, label);

  const system = asSystem(messages[0], `${label}: messages[0]`);
  const systemText = typeof system.content === "string" ? system.content.toLowerCase() : "";
  if (!systemText.includes("positive") || !systemText.includes("negative")) {
    fail(`${label}: SystemMessage ต้องบอกให้ตอบ positive หรือ negative`);
  }

  examples.forEach((example, index) => {
    const human = asHuman(messages[1 + index * 2], `${label}: messages[${1 + index * 2}]`);
    if (human.content !== example.input) {
      fail(`${label}: messages[${1 + index * 2}] ต้องเป็นคำถามตัวอย่าง "${example.input}" ตรงตัว`);
    }
    const ai = asAi(messages[2 + index * 2], `${label}: messages[${2 + index * 2}]`);
    if (ai.content !== example.output) {
      fail(`${label}: messages[${2 + index * 2}] ต้องเป็นคำตอบตัวอย่าง "${example.output}" ตรงตัว`);
    }
  });

  const lastIndex = messages.length - 1;
  const last = asHuman(messages[lastIndex], `${label}: messages[${lastIndex}]`);
  if (last.content !== input) {
    fail(`${label}: ข้อความสุดท้ายต้องเป็นคำถามจริง "${input}" ตรงตัว`);
  }
}

exercise(1, "ยกตัวอย่างคำถาม–คำตอบให้โมเดลทำตาม", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  lesson.buildFewShot(PAIRS.map((pair) => ({ ...pair })), "สินค้าดีมาก ส่งไว");

  // ---------- ตรวจจากข้อมูลล้วน ไม่เรียก API ----------
  expectMessages(PAIRS, "สินค้าดีมาก ส่งไว", "สองตัวอย่าง");
  expectMessages([], "วันนี้อากาศดี", "ไม่มีตัวอย่าง");
  expectMessages(
    [...PAIRS, { input: "ส่งช้าไปหน่อย แต่ของโอเค", output: "positive" }],
    "โดยรวมพอใจ",
    "สามตัวอย่าง",
  );

  // ---------- ตรวจรูปแบบของโค้ดในข้อ ----------
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/\bnew\s+SystemMessage\s*\(/.test(source)) fail("ต้องสร้างคำสั่งด้วย new SystemMessage(...)");
  if (!/\bnew\s+HumanMessage\s*\(/.test(source)) fail("ต้องสร้างคำถามด้วย new HumanMessage(...)");
  if (!/\bnew\s+AIMessage\s*\(/.test(source)) fail("ต้องสร้างคำตอบตัวอย่างด้วย new AIMessage(...)");

  // ---------- ยิงจริงหนึ่งครั้ง: ตัวอย่างที่วางไว้ต้องทำให้โมเดลตอบตามรูปแบบ ----------
  const examples: Example[] = [
    { input: "สินค้าดีมาก ประทับใจ", output: "positive" },
    { input: "ของเสีย ใช้ไม่ได้เลย", output: "negative" },
  ];
  const messages = lesson.buildFewShot(examples, "สินค้าดีมาก ส่งไว");
  const response = await lesson.model.invoke(messages);
  const content = response.content;
  expectString(content, "คำตอบของโมเดล");
  if (!content.trim().toLowerCase().includes("positive")) {
    fail(`โมเดลตอบ "${content.trim()}" ซึ่งไม่มีคำว่า positive: ตัวอย่างที่วางไว้ต้องทำให้โมเดลตอบตามรูปแบบ`);
  }
});
