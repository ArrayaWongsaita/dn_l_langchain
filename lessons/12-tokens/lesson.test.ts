// ตัวตรวจของบท 12: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { AIMessage } from "@langchain/core/messages";
import {
  exercise,
  expectEqual,
  fail,
  readSource,
  exerciseSource,
  stripComments,
  TodoError,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

/** AIMessage ปลอมสำหรับตรวจ: มีตัวเลข token ตามที่กำหนด ไม่ต้องเรียก API */
function fake(inputTokens: number, outputTokens: number): AIMessage {
  return new AIMessage({
    content: "ข้อความทดสอบ",
    usage_metadata: {
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      total_tokens: inputTokens + outputTokens,
    },
  });
}

/** ผลลัพธ์ต้องเป็นตัวเลขจริง ไม่ใช่ข้อความ และต้องไม่ใช่ Infinity หรือ NaN */
function asNumber(value: unknown): number {
  if (typeof value !== "number") fail(`costRatio ต้องคืนตัวเลข (number) แต่ได้ ${typeof value}`);
  if (!Number.isFinite(value)) fail("costRatio ห้ามคืน Infinity หรือ NaN: ถ้าฝั่งอังกฤษเป็น 0 ต้องคืน 0");
  return value;
}

/** เทียบ token ขาเข้าของสองข้อความ แล้วต้องได้อัตราส่วนตามที่คาด */
function expectRatio(thaiInput: number, englishInput: number, expected: number): void {
  const got = asNumber(lesson.costRatio(fake(thaiInput, 30), fake(englishInput, 8)));
  expectEqual(got, expected, `อัตราส่วน token ขาเข้า (ไทย ${thaiInput} / อังกฤษ ${englishInput})`);
}

/** เรียกเมื่อข้อความไม่มี usage_metadata: ต้องได้ 0 ไม่ใช่ throw */
function ratioWithoutUsage(thai: AIMessage, english: AIMessage): unknown {
  try {
    return lesson.costRatio(thai, english);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    fail("เมื่อข้อความไม่มี usage_metadata ต้องคืน 0 ไม่ใช่ทำให้โปรแกรมพัง — เช็กว่ามี usage_metadata ก่อนอ่าน");
  }
}

exercise(1, "เทียบจำนวน token ของประโยคไทยกับประโยคอังกฤษ", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  lesson.costRatio(fake(12, 30), fake(5, 8));

  // ตรวจจากข้อมูลปลอมก่อน: ยังไม่เรียก API
  expectRatio(12, 5, 2.4);
  expectRatio(9, 3, 3);
  expectRatio(10, 4, 2.5);
  expectRatio(7, 3, 2.3);

  // อังกฤษมี 0 token: ต้องคืน 0 ไม่ใช่ Infinity
  const zeroEnglish = asNumber(lesson.costRatio(fake(12, 30), fake(0, 8)));
  expectEqual(zeroEnglish, 0, "เมื่ออังกฤษมี 0 token ต้องคืน 0");

  // ไม่มี usage_metadata: ต้องคืน 0 ไม่ใช่ throw
  const noUsageThai = asNumber(ratioWithoutUsage(new AIMessage({ content: "ไม่มีตัวเลข" }), fake(5, 8)));
  expectEqual(noUsageThai, 0, "เมื่อข้อความไทยไม่มี usage_metadata ต้องคืน 0");
  const noUsageEnglish = asNumber(ratioWithoutUsage(fake(12, 30), new AIMessage({ content: "ไม่มีตัวเลข" })));
  expectEqual(noUsageEnglish, 0, "เมื่อข้อความอังกฤษไม่มี usage_metadata ต้องคืน 0");

  // ตรวจรูปแบบโค้ด: ต้องอ่าน token ขาเข้าจาก usage_metadata ไม่ใช่ค่าตายตัว
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!source.includes("usage_metadata")) fail("ต้องอ่านจำนวน token จาก usage_metadata ของ AIMessage");
  if (!source.includes("input_tokens")) fail("ต้องนับ token ขาเข้าจาก input_tokens ไม่ใช่ output_tokens หรือ total_tokens");
  if (source.includes("2.4") || source.includes("2.3")) {
    fail("ห้ามเขียนอัตราส่วนตายตัวในโค้ด: ต้องคำนวณจากจำนวน token ที่รับเข้ามา");
  }

  // สุดท้ายยิงจริงหนึ่งคู่: ประโยคเดียวกันคนละภาษา แล้วดูว่าอัตราส่วนเป็นตัวเลขที่ใช้ได้
  const thai = await lesson.model.invoke("สวัสดี วันนี้คุณเป็นอย่างไรบ้าง");
  const english = await lesson.model.invoke("Hello, how are you today?");
  const live = asNumber(lesson.costRatio(thai, english));
  if (!(live > 0)) fail("อัตราส่วนจากคำตอบจริงต้องมากกว่า 0: อ่าน token ขาเข้าจาก usage_metadata");
});
