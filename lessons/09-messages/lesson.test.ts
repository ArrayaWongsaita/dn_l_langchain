// ตัวตรวจของบท 09: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { SystemMessage, HumanMessage, BaseMessage } from "@langchain/core/messages";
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

/** ตรวจว่าข้อความแรกเป็น SystemMessage พร้อมบอกสิ่งที่ผู้เรียนทำผิด */
function expectSystemMessage(value: unknown): SystemMessage {
  if (value instanceof SystemMessage) return value;
  if (value instanceof HumanMessage) fail("ข้อความแรกต้องเป็น SystemMessage ไม่ใช่ HumanMessage");
  if (value instanceof BaseMessage) fail(`ข้อความแรกต้องเป็น SystemMessage ไม่ใช่ ${value.constructor.name}`);
  if (Array.isArray(value)) fail("ข้อความแรกเป็น array: ต้องสร้างด้วย new SystemMessage(...)");
  if (typeof value === "object" && value !== null) {
    fail("ได้ object ธรรมดา ต้องใช้คลาส SystemMessage / HumanMessage");
  }
  fail("ข้อความแรกต้องเป็น SystemMessage");
}

/** ตรวจว่าข้อความที่สองเป็น HumanMessage พร้อมบอกสิ่งที่ผู้เรียนทำผิด */
function expectHumanMessage(value: unknown): HumanMessage {
  if (value instanceof HumanMessage) return value;
  if (value instanceof SystemMessage) fail("ข้อความที่สองต้องเป็น HumanMessage ไม่ใช่ SystemMessage");
  if (value instanceof BaseMessage) fail(`ข้อความที่สองต้องเป็น HumanMessage ไม่ใช่ ${value.constructor.name}`);
  if (Array.isArray(value)) fail("ข้อความที่สองเป็น array: ต้องสร้างด้วย new HumanMessage(...)");
  if (typeof value === "object" && value !== null) {
    fail("ได้ object ธรรมดา ต้องใช้คลาส SystemMessage / HumanMessage");
  }
  fail("ข้อความที่สองต้องเป็น HumanMessage");
}

/** ตรวจข้อความของประโยคหนึ่งจากข้อมูลอย่างเดียว ไม่เรียก API */
function expectMessages(sentence: string): void {
  const messages: unknown = lesson.buildTranslateMessages(sentence);
  if (!Array.isArray(messages)) {
    fail(`ต้องคืน array ของข้อความ 2 ข้อความ แต่ได้ ${typeof messages}`);
  }
  if (messages.length !== 2) {
    fail(`ต้องมี 2 ข้อความ (SystemMessage กับ HumanMessage) แต่ได้ ${messages.length}`);
  }
  if (messages[0] instanceof HumanMessage && messages[1] instanceof SystemMessage) {
    fail("สลับลำดับ: SystemMessage ต้องมาก่อน HumanMessage");
  }

  const system = expectSystemMessage(messages[0]);
  const human = expectHumanMessage(messages[1]);

  expectString(system.content, "content ของ SystemMessage");
  if (human.content !== sentence) {
    fail(`HumanMessage ต้องมี content เป็นประโยคที่ส่งเข้ามา "${sentence}" ตรงตัว`);
  }
}

exercise(1, "สร้างข้อความสำหรับบอทแปลภาษาด้วยคลาส", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  lesson.buildTranslateMessages("ฉันหิวข้าว");

  // ตรวจจากข้อมูลล้วน: สามประโยคต้องได้ HumanMessage ที่ content ตรงกับที่ส่งไป
  expectMessages("ฉันหิวข้าว");
  expectMessages("วันนี้อากาศร้อน");
  expectMessages("แมวกินปลา");

  // รูปแบบของโค้ดในข้อ: ต้องสร้างข้อความด้วยคลาส ไม่ใช่ object ธรรมดา
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/\bnew\s+SystemMessage\s*\(/.test(source)) fail("ต้องสร้าง SystemMessage ด้วย new SystemMessage(...)");
  if (!/\bnew\s+HumanMessage\s*\(/.test(source)) fail("ต้องสร้าง HumanMessage ด้วย new HumanMessage(...)");

  const file = readSource(LESSON_FILE);
  if (!file.includes("@langchain/core/messages")) {
    fail('ต้อง import SystemMessage กับ HumanMessage จาก "@langchain/core/messages"');
  }

  // สุดท้ายยิงจริงหนึ่งครั้ง: ข้อความที่สร้างต้องใช้กับโมเดลได้ และได้คำตอบเป็นข้อความ
  const response = await lesson.model.invoke(lesson.buildTranslateMessages("ฉันหิวข้าว"));
  expectString(response.content, "คำตอบจากการแปล");
});
