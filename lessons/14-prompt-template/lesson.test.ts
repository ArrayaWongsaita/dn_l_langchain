// ตัวตรวจของบท 14: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import type { BaseMessage } from "@langchain/core/messages";
import { ChatPromptTemplate } from "@langchain/core/prompts";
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

type Values = { language: string; text: string };

/** ค่าที่ผู้เรียนคืนมาต้องเป็นแม่แบบจริง ไม่ใช่ string หรือ object ธรรมดา */
function asTemplate(value: unknown): ChatPromptTemplate {
  if (typeof value === "string") {
    fail("ได้ string ต้องคืน ChatPromptTemplate");
  }
  if (!(value instanceof ChatPromptTemplate)) {
    fail("ต้องคืนแม่แบบที่สร้างด้วย ChatPromptTemplate.fromMessages([...])");
  }
  return value;
}

/** เติมค่าลงแม่แบบ; แม่แบบที่ตั้งชื่อช่องไม่ตรงจะพังตรงนี้ จึงบอกช่องที่พบให้เห็น */
async function fill(template: ChatPromptTemplate, values: Values, label: string): Promise<BaseMessage[]> {
  try {
    return await template.formatMessages(values);
  } catch {
    fail(
      `${label}: เติมค่าลงแม่แบบไม่สำเร็จ — แม่แบบต้องมีช่อง {language} และ {text} เท่านั้น (ช่องที่พบ: ${template.inputVariables.join(", ")})`,
    );
  }
}

/** content ของข้อความหนึ่งต้องเป็นข้อความ (string) ไม่ใช่ก้อนข้อมูลอื่น */
function contentOf(message: BaseMessage, label: string): string {
  if (typeof message.content !== "string") {
    fail(`${label} ต้องมี content เป็นข้อความ (string)`);
  }
  return message.content;
}

/** ตรวจว่าแม่แบบให้ system กับ human ครบ และเติมค่าลงในช่องจริง */
async function expectFilled(template: ChatPromptTemplate, values: Values, label: string): Promise<void> {
  const messages = await fill(template, values, label);
  if (messages.length !== 2) {
    fail(`${label}: ต้องได้ 2 ข้อความ (system กับ human) แต่ได้ ${messages.length}`);
  }
  if (messages[0].getType() !== "system") {
    fail(`${label}: ข้อความแรกต้องเป็น system แต่ได้ ${messages[0].getType()}`);
  }
  if (messages[1].getType() !== "human") {
    fail(`${label}: ข้อความที่สองต้องเป็น human แต่ได้ ${messages[1].getType()}`);
  }

  const system = contentOf(messages[0], `${label}: ข้อความ system`);
  if (!system.includes(values.language)) {
    fail(`${label}: ข้อความ system ต้องมีภาษาเป้าหมาย "${values.language}" ที่เติมจาก {language} ไม่ใช่ค่าตายตัว`);
  }
  const human = contentOf(messages[1], `${label}: ข้อความ human`);
  if (human !== values.text) {
    fail(`${label}: ข้อความ human ต้องเป็นข้อความที่ส่งเข้ามา "${values.text}" ตรงตัว`);
  }
}

exercise(1, "สร้างแม่แบบคำสั่งให้บอทแปลภาษา", async () => {
  // เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const prompt = asTemplate(lesson.makeTranslatePrompt());

  // ตรวจด้วยข้อมูลล้วน ไม่เรียก API: สองชุดค่าต่างกันต้องถูกเติมลงช่องจริง
  await expectFilled(prompt, { language: "อังกฤษ", text: "ฉันหิว" }, "ชุดแรก");
  await expectFilled(prompt, { language: "ญี่ปุ่น", text: "สวัสดี" }, "ชุดที่สอง");

  // ชื่อช่องในแม่แบบต้องมีแค่สองชื่อนี้ และตรงกับค่าที่ส่งเข้ามา
  const variables = [...prompt.inputVariables].sort().join(",");
  if (variables !== "language,text") {
    fail(`ช่องของแม่แบบต้องมีแค่ language กับ text แต่ได้ [${prompt.inputVariables.join(", ")}]`);
  }

  // ตรวจรูปแบบโค้ด: บทนี้สอนสร้างแม่แบบด้วย fromMessages ไม่ใช่ต่อ string เอง
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/ChatPromptTemplate\s*\.\s*fromMessages\s*\(/.test(source)) {
    fail("ต้องสร้างแม่แบบด้วย ChatPromptTemplate.fromMessages([...])");
  }

  // สุดท้ายยิงจริงหนึ่งครั้ง: แม่แบบที่เติมค่าแล้วต้องใช้กับโมเดลได้
  const messages = await fill(prompt, { language: "อังกฤษ", text: "ฉันหิว" }, "ก่อนเรียกโมเดล");
  const response = await lesson.model.invoke(messages);
  expectString(response.content, "คำตอบจริงจากโมเดล");
});
