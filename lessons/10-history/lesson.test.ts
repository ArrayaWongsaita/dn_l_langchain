// ตัวตรวจของบท 10: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { AIMessage, HumanMessage, type BaseMessage } from "@langchain/core/messages";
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

/** ตรวจว่าเป็น HumanMessage พร้อมบอกสิ่งที่ผู้เรียนทำผิด */
function expectHuman(value: unknown, label: string): HumanMessage {
  if (value instanceof HumanMessage) return value;
  if (value instanceof AIMessage) fail(`${label} ต้องเป็น HumanMessage (คำถามของคน) แต่ได้ AIMessage (คำตอบของโมเดล)`);
  if (typeof value === "string") fail(`${label} ต้องเป็น HumanMessage ไม่ใช่ string: สร้างด้วย new HumanMessage(...) ก่อนใส่ใน array`);
  if (typeof value === "object" && value !== null) fail(`${label} เป็น object ธรรมดา ต้องสร้างด้วยคลาส HumanMessage`);
  fail(`${label} ต้องเป็น HumanMessage`);
}

/** ตรวจว่าเป็น AIMessage พร้อมบอกสิ่งที่ผู้เรียนทำผิด */
function expectAi(value: unknown, label: string): AIMessage {
  if (value instanceof AIMessage) return value;
  if (value instanceof HumanMessage) fail(`${label} ต้องเป็น AIMessage (คำตอบของโมเดล) แต่ได้ HumanMessage (คำถามของคน)`);
  if (typeof value === "string") fail(`${label} ต้องเป็น AIMessage ไม่ใช่ string: สร้างด้วย new AIMessage(...) ก่อนใส่ใน array`);
  if (typeof value === "object" && value !== null) fail(`${label} เป็น object ธรรมดา ต้องสร้างด้วยคลาส AIMessage`);
  fail(`${label} ต้องเป็น AIMessage`);
}

exercise(1, "ต่อประวัติบทสนทนาด้วยคำถามและคำตอบของรอบใหม่", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  lesson.addTurn([], "ฉันหิวข้าว", "งั้นไปกินข้าวสิ");

  // ---------- ตรวจจากข้อมูลล้วน ไม่เรียก API ----------

  // 1) เริ่มจากประวัติว่าง: ต้องได้คำถามแล้วตามด้วยคำตอบ
  const empty: BaseMessage[] = [];
  const first = lesson.addTurn(empty, "ฉันหิวข้าว", "งั้นไปกินข้าวสิ");
  if (!Array.isArray(first)) fail(`addTurn ต้องคืน array ของข้อความ แต่ได้ ${typeof first}`);
  if (empty.length !== 0) fail("แก้ array เดิมโดยตรง (mutate) ต้องคืน array ใหม่");
  if (first.length !== 2) fail(`จากประวัติว่างต้องได้ 2 ข้อความ (คำถามแล้วตามด้วยคำตอบ) แต่ได้ ${first.length}`);
  if (first === empty) fail("ต้องคืน array ใหม่ ไม่ใช่ array เดิมที่รับเข้ามา");
  if (first[0] instanceof AIMessage && first[1] instanceof HumanMessage) {
    fail("สลับลำดับ: HumanMessage (คำถาม) ต้องมาก่อน AIMessage (คำตอบ)");
  }
  const firstHuman = expectHuman(first[0], "ข้อความแรก");
  if (firstHuman.content !== "ฉันหิวข้าว") fail('HumanMessage ต้องมี content เป็นคำถามที่ส่งเข้ามา "ฉันหิวข้าว" ตรงตัว');
  const firstAi = expectAi(first[1], "ข้อความที่สอง");
  if (firstAi.content !== "งั้นไปกินข้าวสิ") fail('AIMessage ต้องมี content เป็นคำตอบที่ส่งเข้ามา "งั้นไปกินข้าวสิ" ตรงตัว');

  // 2) ต่อจากประวัติเดิม: ของเดิมต้องอยู่ครบ เป็น object เดิม และยังมีสองข้อความ
  const old: BaseMessage[] = [new HumanMessage("ฉันชื่อมะลิ"), new AIMessage("ยินดีที่ได้รู้จัก มะลิ")];
  const next = lesson.addTurn(old, "ฉันชื่ออะไร", "คุณชื่อมะลิ");
  if (!Array.isArray(next)) fail(`addTurn ต้องคืน array ของข้อความ แต่ได้ ${typeof next}`);
  if (old.length !== 2) fail("แก้ array เดิมโดยตรง (mutate) ต้องคืน array ใหม่");
  if (next.length !== 4) fail(`ต่อจากประวัติเดิม 2 ข้อความต้องได้ 4 ข้อความ แต่ได้ ${next.length}`);
  if (next === old) fail("ต้องคืน array ใหม่ ไม่ใช่ array เดิมที่รับเข้ามา");
  if (next[0] !== old[0] || next[1] !== old[1]) {
    fail("ประวัติเดิมต้องอยู่ข้างหน้าและเป็นข้อความชุดเดิม ไม่สร้างใหม่หรือตัดทิ้ง");
  }
  const nextHuman = expectHuman(next[2], "ข้อความที่ 3");
  if (nextHuman.content !== "ฉันชื่ออะไร") fail('HumanMessage ต้องมี content เป็นคำถามที่ส่งเข้ามา "ฉันชื่ออะไร" ตรงตัว');
  const nextAi = expectAi(next[3], "ข้อความที่ 4");
  if (nextAi.content !== "คุณชื่อมะลิ") fail('AIMessage ต้องมี content เป็นคำตอบที่ส่งเข้ามา "คุณชื่อมะลิ" ตรงตัว');

  // ---------- ตรวจรูปแบบของโค้ดในข้อ ----------
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/\bnew\s+HumanMessage\s*\(/.test(source)) fail("ต้องสร้างคำถามของคนด้วย new HumanMessage(...)");
  if (!/\bnew\s+AIMessage\s*\(/.test(source)) fail("ต้องสร้างคำตอบของโมเดลด้วย new AIMessage(...)");

  // ---------- ยิงจริงหนึ่งครั้ง: ประวัติที่ต่อแล้วต้องทำให้โมเดลตอบต่อเนื่องได้ ----------
  const history = lesson.addTurn([], "ฉันชื่อมะลิ จำไว้นะ", "ได้เลย มะลิ");
  const answer = await lesson.model.invoke([...history, new HumanMessage("ฉันชื่ออะไร")]);
  expectString(answer.content, "คำตอบของโมเดล");
  if (!answer.content.includes("มะลิ")) {
    fail("คำตอบไม่พูดถึงมะลิ: ประวัติที่ส่งไปยังไม่ครบทั้งคำถามและคำตอบของรอบแรก");
  }
});
