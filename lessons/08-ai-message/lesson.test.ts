// ตัวตรวจของบท 08: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { AIMessage } from "@langchain/core/messages";
import {
  exercise,
  expectEqual,
  expectString,
  fail,
  readSource,
  exerciseSource,
  stripComments,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

/** เรียก summarize แล้วตรวจรูปร่างของผล: object ที่มีแค่ text กับ totalTokens */
function asSummary(message: AIMessage, label: string): { text: string; totalTokens: number } {
  const result: unknown = lesson.summarize(message);
  if (typeof result !== "object" || result === null || Array.isArray(result)) {
    fail(`${label}: summarize ต้องคืน object ที่มี text กับ totalTokens`);
  }
  const fields = result as Record<string, unknown>;
  if ("content" in fields && "usage_metadata" in fields) {
    fail(`${label}: คืน AIMessage ทั้งก้อน — summarize ต้องคืน object ที่มีแค่ text กับ totalTokens`);
  }
  for (const key of Object.keys(fields)) {
    if (key !== "text" && key !== "totalTokens") {
      fail(`${label}: มี property "${key}" เกินมา — คืนแค่ text กับ totalTokens`);
    }
  }
  if (typeof fields.text !== "string") {
    fail(`${label}: text ต้องเป็นข้อความ (string) แต่ได้ ${typeof fields.text}`);
  }
  if (typeof fields.totalTokens !== "number") {
    fail(`${label}: totalTokens ต้องเป็นตัวเลข (number) แต่ได้ ${typeof fields.totalTokens}`);
  }
  return { text: fields.text, totalTokens: fields.totalTokens };
}

exercise(1, "อ่านข้อความและจำนวน token จาก AIMessage", async () => {
  // เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const greeting = asSummary(
    new AIMessage({
      content: "สวัสดี",
      usage_metadata: { input_tokens: 3, output_tokens: 4, total_tokens: 7 },
    }),
    "ข้อความแรก",
  );
  expectEqual(greeting.text, "สวัสดี", "text (จาก content)");
  expectEqual(greeting.totalTokens, 7, "totalTokens (จาก usage_metadata.total_tokens)");

  const cat = asSummary(
    new AIMessage({
      content: "แมวกินปลา",
      usage_metadata: { input_tokens: 11, output_tokens: 5, total_tokens: 16 },
    }),
    "ข้อความที่สอง",
  );
  expectEqual(cat.text, "แมวกินปลา", "text ของข้อความที่สอง");
  expectEqual(cat.totalTokens, 16, "totalTokens ของข้อความที่สอง");

  const noUsage = asSummary(new AIMessage({ content: "ยังไม่มีตัวเลข" }), "ข้อความที่ไม่มี usage_metadata");
  expectEqual(noUsage.text, "ยังไม่มีตัวเลข", "text ของข้อความที่ไม่มี usage_metadata");
  expectEqual(noUsage.totalTokens, 0, "totalTokens เมื่อ usage_metadata ไม่มี (ต้องเป็น 0)");

  // ตรวจรูปแบบโค้ด: ต้องอ่านจาก content กับ usage_metadata และห้ามพิมพ์จำนวน token ตายตัว
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!source.includes("content")) fail("ต้องอ่านข้อความของคำตอบจาก content");
  if (!source.includes("usage_metadata")) fail("ต้องอ่านจำนวน token จาก usage_metadata");
  if (source.includes("7") || source.includes("16")) {
    fail("ห้ามเขียนจำนวน token ตายตัวในโค้ด: totalTokens ต้องอ่านจาก usage_metadata");
  }

  // สุดท้ายเรียกจริงหนึ่งครั้ง: ผลของบทที่ 07 ต้องอ่านได้ทั้งข้อความและจำนวน token
  const live = await lesson.askMessage("ตอบคำเดียวว่า ok");
  const summary = asSummary(live, "ข้อความจากโมเดลจริง");
  expectString(summary.text, "text ของคำตอบจริง");
  if (!(summary.totalTokens > 0)) {
    fail("totalTokens ของคำตอบจริงต้องมากกว่า 0: คำตอบจากผู้ให้บริการมี usage_metadata");
  }
});
