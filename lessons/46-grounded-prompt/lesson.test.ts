// ตัวตรวจของบท 46: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import type { BaseMessage } from "@langchain/core/messages";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { exercise, fail, readSource, exerciseSource, stripComments } from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

/** ค่าที่ผู้เรียนคืนมาต้องเป็นแม่แบบจริง ไม่ใช่ string หรือค่าอื่น */
function asTemplate(value: unknown): ChatPromptTemplate {
  if (typeof value === "string") {
    fail("ได้ string กลับมา: ข้อนี้ต้องคืนแม่แบบที่สร้างด้วย ChatPromptTemplate.fromMessages([...])");
  }
  if (!(value instanceof ChatPromptTemplate)) {
    fail(`ต้องคืนแม่แบบ ChatPromptTemplate ที่สร้างด้วย fromMessages([...]) แต่ได้ ${typeof value}`);
  }
  return value;
}

/** ข้อความของ message หนึ่ง (แม่แบบที่เขียนด้วย string ให้ content เป็น string) */
function textOf(message: BaseMessage): string {
  return typeof message.content === "string" ? message.content : JSON.stringify(message.content);
}

/** บรรทัดแรกของ error ไว้ใส่ในข้อความแจ้ง */
function firstLine(error: unknown): string {
  return String((error as Error)?.message ?? error).split("\n")[0];
}

/** คำตอบของโมเดลตัดให้สั้นและเป็นบรรทัดเดียว พอเอาไปใส่ข้อความแจ้ง */
function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 80);
}

/** เติมค่าลงแม่แบบ; แม่แบบที่ตั้งชื่อช่องไม่ตรงจะพังตรงนี้ จึงบอกช่องที่พบให้เห็น */
async function format(template: ChatPromptTemplate, values: Record<string, string>, what: string): Promise<BaseMessage[]> {
  try {
    return await template.formatMessages(values);
  } catch (error) {
    fail(`${what}: เติมค่าลงแม่แบบไม่สำเร็จ (${firstLine(error)}) — ช่องของแม่แบบคือ [${template.inputVariables.join(", ")}]`);
  }
}

/** ถามจริงหนึ่งครั้งด้วยบริบทของบท ข้อความมาจากแม่แบบที่ผู้เรียนเขียน */
async function ask(prompt: ChatPromptTemplate, question: string): Promise<string> {
  const messages = await format(prompt, { context: lesson.CONTEXT, question }, `ถาม "${question}"`);
  const response = await lesson.model.invoke(messages);
  return textOf(response as BaseMessage);
}

exercise(1, "สร้างแม่แบบคำสั่งที่ตอบจากบริบทเท่านั้น", async () => {
  // เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const prompt = asTemplate(lesson.makeRagPrompt());

  // ---------- 1) ชื่อช่องของแม่แบบ (ไม่เรียกโมเดล) ----------
  const variables = prompt.inputVariables;
  if (!variables.includes("context")) {
    fail(`แม่แบบไม่มีช่อง {context} (ช่องที่พบ: [${variables.join(", ")}]) — บริบทต้องมาจากช่องนี้`);
  }
  if (!variables.includes("question")) {
    fail(`แม่แบบไม่มีช่อง {question} (ช่องที่พบ: [${variables.join(", ")}]) — คำถามต้องมาจากช่องนี้`);
  }
  const extra = variables.filter((name) => name !== "context" && name !== "question");
  if (extra.length > 0) {
    fail(`แม่แบบมีช่องเกินมา [${extra.join(", ")}]: ข้อนี้ต้องมีแค่ context กับ question`);
  }

  // ---------- 2) เติมค่าปลอมลงไป ดูว่าค่าไปอยู่ข้อความไหน (ไม่เรียกโมเดล) ----------
  const messages = await format(prompt, { context: "A", question: "B" }, "เติมค่าปลอม");
  const system = messages.find((message) => message.getType() === "system");
  const human = messages.find((message) => message.getType() === "human");
  if (!system) fail('แม่แบบต้องมีข้อความ system ที่เป็นคำสั่งให้ตอบจากบริบท (ช่อง "system")');
  if (!human) fail('แม่แบบต้องมีข้อความ human ที่ใส่บริบทกับคำถาม (ช่อง "human")');
  if (!textOf(system).includes("ไม่ทราบ")) {
    fail('ข้อความ system ต้องสั่งให้ตอบ "ไม่ทราบ" ตรงตัวเมื่อบริบทไม่มีคำตอบ');
  }
  if (!textOf(human).includes("A")) {
    fail("บริบทไม่ได้ถูกวางในข้อความ human: human ต้องมีช่อง {context} ที่เติมแล้วเห็นบริบทตรงนั้น");
  }
  if (!textOf(human).includes("B")) {
    fail("คำถามไม่ได้ถูกวางในข้อความ human: human ต้องมีช่อง {question} ที่เติมแล้วเห็นคำถามตรงนั้น");
  }

  // ---------- 3) รูปแบบโค้ด: บทนี้สร้างแม่แบบด้วย fromMessages (บทที่ 14) ----------
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/ChatPromptTemplate\s*\.\s*fromMessages\s*\(/.test(source)) {
    fail("ต้องสร้างแม่แบบด้วย ChatPromptTemplate.fromMessages([...])");
  }

  // ---------- 4) ถามจริงสองครั้ง: เรื่องที่บริบทตอบได้ กับเรื่องที่บริบทไม่มี ----------
  const answered = await ask(prompt, "พนักงานประจำมีวันลาพักร้อนกี่วันต่อปี");
  if (!answered.includes("12")) {
    fail(`บริบทบอกว่าลาพักร้อนได้ 12 วันต่อปี แต่คำตอบคือ "${oneLine(answered)}" — ต้องตอบจากบริบทที่วางให้`);
  }

  const refused = await ask(prompt, "ลาบวชได้กี่วัน");
  if (!refused.includes("ไม่ทราบ")) {
    fail(`บริบทไม่ได้พูดถึงการลาบวช แต่คำตอบคือ "${oneLine(refused)}" — เรื่องที่บริบทไม่มีคำตอบต้องได้ "ไม่ทราบ"`);
  }
});
