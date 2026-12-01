// ตัวตรวจของบท 16: ผู้เรียนไม่ต้องแก้ไฟล์นี้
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

exercise(1, "แปลง AIMessage เป็นข้อความด้วย StringOutputParser", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const result: unknown = await lesson.ask("ตอบคำเดียวว่า ok");

  // ตรวจรูปแบบของโค้ดในข้อ: บทนี้สอนให้ใช้ parser ไม่ใช่อ่าน .content เอง
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (source.includes(".content")) {
    fail("ห้ามอ่าน .content เอง: บทนี้ให้ StringOutputParser แปลง AIMessage เป็นข้อความ");
  }
  if (!source.includes("StringOutputParser")) {
    fail("ต้องใช้ StringOutputParser แปลง AIMessage เป็นข้อความก่อนคืนค่า");
  }
  if (!source.includes(".invoke(")) {
    fail("ต้องเรียก .invoke(...) ของ StringOutputParser กับผลที่โมเดลตอบ");
  }

  // ผลที่ได้ต้องเป็นข้อความจริง ไม่ใช่ AIMessage หรือ Promise ที่ยังไม่ถูก await
  if (typeof result !== "string") {
    fail(`ask ต้องคืนข้อความ (string) แต่ได้ ${typeof result}: ต้องคืนข้อความที่ได้จาก parser`);
  }
  if (result.includes("[object Promise]")) {
    fail('ask คืน "[object Promise]" แทนคำตอบ: ต้อง await ผลของ parser ก่อนคืนค่า');
  }
  expectString(result, "ข้อความที่ ask คืนมา");
});
