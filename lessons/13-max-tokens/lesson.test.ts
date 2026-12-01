// ตัวตรวจของบท 13: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { AIMessage } from "@langchain/core/messages";
import { ChatGroq } from "@langchain/groq";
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

/** เรียก wasCut แล้วตรวจว่าได้ true/false ตรงกับที่ควรเป็น; ถ้ายังเป็น stub (todo) ให้ไหลออกไปเป็น 📝 */
function expectCut(message: AIMessage, expected: boolean, label: string): void {
  let result: unknown;
  try {
    result = lesson.wasCut(message);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    fail(`${label}: wasCut ต้องไม่พัง — เช็กว่ามีค่าก่อนอ่าน และคืน false เมื่อไม่มีข้อมูลนั้น`);
  }
  if (typeof result !== "boolean") {
    fail(`${label}: ต้องคืน true หรือ false (boolean) แต่ได้ ${typeof result}`);
  }
  if (result !== expected) {
    const reason = message.response_metadata?.finish_reason;
    fail(`${label}: ต้องคืน ${expected} แต่ได้ ${result} (finish_reason = ${JSON.stringify(reason)})`);
  }
}

exercise(1, "บอกว่าคำตอบถูกตัดเพราะชนเพดานหรือไม่", async () => {
  // เรียกฟังก์ชันของผู้เรียนก่อนด้วยข้อความที่สร้างเอง: stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  expectCut(
    new AIMessage({ content: "x", response_metadata: { finish_reason: "length" } }),
    true,
    "ข้อความที่ถูกตัดกลางประโยค",
  );

  expectCut(
    new AIMessage({
      content: "เรื่องแมวที่เล่าจนจบครบทุกตอนและปิดท้ายสวยงาม",
      response_metadata: { finish_reason: "stop" },
    }),
    false,
    "ข้อความที่โมเดลตอบจบเอง",
  );

  const noMetadata = new AIMessage({ content: "x" });
  delete (noMetadata as { response_metadata?: unknown }).response_metadata;
  expectCut(noMetadata, false, "ข้อความที่ไม่มี response_metadata");

  expectCut(new AIMessage({ content: "x" }), false, "ข้อความที่ไม่มี finish_reason");

  expectCut(
    new AIMessage({
      content: "ข้อความยาวๆ ที่ถูกระบบกรองทิ้ง",
      response_metadata: { finish_reason: "content_filter" },
    }),
    false,
    "ข้อความที่ finish_reason เป็นค่าแปลกใหม่",
  );

  // ตรวจรูปแบบโค้ด: คำตอบต้องมาจาก finish_reason ใน response_metadata ไม่ใช่เดาจากความยาว content
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!source.includes("response_metadata")) fail("ต้องอ่าน response_metadata ของ AIMessage ไม่ใช่ฟิลด์อื่น");
  if (!source.includes("finish_reason")) fail("ต้องดู finish_reason ว่าโมเดลหยุดเพราะอะไร");

  // สุดท้ายเรียกจริงหนึ่งครั้ง: เพดาน 5 token สั้นเกินกว่าโมเดลจะเล่านิทานจบ
  const live = await new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 5 }).invoke("เล่านิทานยาวๆ");
  expectCut(live, true, "คำตอบจริงที่ตั้ง maxTokens 5");
});
