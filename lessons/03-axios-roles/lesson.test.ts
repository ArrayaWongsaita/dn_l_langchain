// ตัวตรวจของบท 03: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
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

/** ข้อความหนึ่งข้อความ: ต้องมี role กับ content เป็นข้อความ และไม่มี property อื่น */
function asMessage(value: unknown, label: string): { role: string; content: string } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(`${label} ต้องเป็น object ที่มี role กับ content`);
  }
  const message = value as Record<string, unknown>;
  for (const key of Object.keys(message)) {
    if (key !== "role" && key !== "content") {
      fail(`${label} มี property "${key}" เกินมา: ข้อความมีแค่ role กับ content`);
    }
  }
  if (typeof message.role !== "string") fail(`${label} ต้องมี role เป็นข้อความ (string)`);
  if (typeof message.content !== "string") fail(`${label} ต้องมี content เป็นข้อความ (string)`);
  return { role: message.role, content: message.content };
}

/** ตรวจ messages ของประโยคหนึ่งจากข้อมูลอย่างเดียว ไม่เรียก API */
function expectMessages(sentence: string): void {
  const messages: unknown = lesson.buildMessages(sentence);
  if (!Array.isArray(messages)) {
    fail(`ต้องคืน array ของ message แต่ได้ ${typeof messages}`);
  }
  if (messages.length !== 2) {
    fail(`messages ต้องมี 2 ข้อความ (system กับ user) แต่ได้ ${messages.length}`);
  }

  const first = asMessage(messages[0], "messages[0]");
  const second = asMessage(messages[1], "messages[1]");

  if (first.role === "user" && second.role === "system") {
    fail("สลับลำดับ: system ต้องมาก่อน user");
  }

  if (first.role !== "system") {
    if (first.role.toLowerCase() === "system") {
      fail(`ชื่อ role ต้องเป็นตัวพิมพ์เล็ก "system" แต่ได้ "${first.role}"`);
    }
    fail(`messages[0] ต้องมี role เป็น "system" แต่ได้ "${first.role}"`);
  }
  if (first.content.trim() === "") fail("system message ต้องมี content ที่ไม่ว่าง");

  if (second.role !== "user") {
    if (second.role.toLowerCase() === "user") {
      fail(`ชื่อ role ต้องเป็นตัวพิมพ์เล็ก "user" แต่ได้ "${second.role}"`);
    }
    fail(`messages[1] ต้องมี role เป็น "user" แต่ได้ "${second.role}"`);
  }
  if (second.content !== sentence) {
    fail(`user message ต้องมี content เป็นประโยคที่ส่งเข้ามา "${sentence}" ตรงตัว`);
  }
}

exercise(1, "สร้าง messages ที่สั่งให้โมเดลแปลประโยค", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  lesson.buildMessages("ฉันหิวข้าว");

  // ตรวจจากข้อมูลอย่างเดียว: ประโยคต่างกันต้องได้ user content ต่างกันตามที่ส่งไป
  expectMessages("ฉันหิวข้าว");
  expectMessages("วันนี้อากาศร้อน");
  expectMessages("แมวกินปลา");

  // อ่านโค้ดของผู้เรียน: ห้ามเขียนประโยคทดสอบตายตัวในคำตอบ (ต้องใช้ sentence ที่รับเข้ามา)
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (source.includes("ฉันหิวข้าว")) {
    fail('ห้ามเขียนประโยค "ฉันหิวข้าว" ตายตัวในโค้ด: ต้องใช้ sentence ที่รับเข้ามา');
  }

  // สุดท้ายยิงจริงหนึ่งครั้ง: messages ที่สร้างต้องใช้กับ API ได้ และได้คำตอบเป็นข้อความ
  const answer = await lesson.askGroq(lesson.buildMessages("ฉันหิวข้าว"));
  expectString(answer, "คำตอบที่ได้จากการแปล");
});
