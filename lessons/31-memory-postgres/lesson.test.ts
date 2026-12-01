// ตัวตรวจของบท 31: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { MemorySaver } from "@langchain/langgraph";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import {
  exercise,
  expectString,
  fail,
  readSource,
  exerciseSource,
  stripComments,
  TodoError,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));
const DEFAULT_DATABASE_URL = "postgresql://postgres:postgres@localhost:5439/langchain";
const DROP_TABLES =
  "DROP TABLE IF EXISTS public.checkpoint_writes, public.checkpoint_blobs, public.checkpoints, public.checkpoint_migrations CASCADE";

function shortError(error: unknown): string {
  return String((error as Error)?.message ?? error).split("\n")[0];
}

/** แปลง error ตอนสร้าง saver ให้เป็นข้อความที่บอกว่าต้องแก้อะไร */
function explainSaverError(error: unknown): string {
  const reason = shortError(error);
  if (/Cannot read properties of undefined.*connect/i.test(reason)) {
    return "สร้าง saver ด้วย PostgresSaver.fromConnString(connString) ไม่ใช่ new PostgresSaver() เปล่าๆ";
  }
  if (/ECONNREFUSED|ENOTFOUND|password authentication|does not exist|timeout/i.test(reason)) {
    return `ต่อฐานข้อมูล Postgres ไม่ได้: ${reason} — ตรวจว่า container ของคอร์สรันอยู่`;
  }
  return `makeSaver ทำงานผิดพลาด: ${reason}`;
}

exercise(1, "สร้าง saver ที่พร้อมเก็บความจำลง Postgres", async () => {
  const connString = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
  const client = new Client({ connectionString: connString });
  let saver: unknown;

  try {
    try {
      await client.connect();
    } catch (error) {
      fail(`ต่อฐานข้อมูล Postgres ไม่ได้: ${shortError(error)} — ตรวจว่า container ของคอร์สรันอยู่`);
    }

    // เริ่มจากตารางว่าง: saver ที่ถูกต้องต้องสร้างตารางเหล่านี้ใหม่ได้ด้วย setup()
    await client.query(DROP_TABLES);

    // เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
    try {
      saver = await lesson.makeSaver(connString);
    } catch (error) {
      if (error instanceof TodoError) throw error;
      fail(explainSaverError(error));
    }

    // ---------- ตรวจชนิดของค่าที่คืนมา ไม่เรียก API ----------
    if (saver instanceof MemorySaver) {
      fail("makeSaver ต้องคืน PostgresSaver ที่เก็บลงฐานข้อมูล ไม่ใช่ MemorySaver ที่เก็บในหน่วยความจำ");
    }
    if (!(saver instanceof PostgresSaver)) {
      const kind = saver === null ? "null" : Array.isArray(saver) ? "array" : typeof saver;
      fail(`makeSaver ต้องคืน PostgresSaver แต่ได้ ${kind}`);
    }

    // ---------- ตรวจกับฐานข้อมูลจริงว่า setup() สร้างตารางแล้ว ----------
    const table = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'checkpoints'",
    );
    if ((table.rowCount ?? 0) === 0) {
      fail("ยังไม่มีตาราง checkpoints ในฐานข้อมูล: ต้อง await setup() ให้เสร็จก่อนคืน saver");
    }

    // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
    const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
    if (!/\bPostgresSaver\s*\.\s*fromConnString\s*\(/.test(source)) {
      fail("ต้องสร้าง saver ด้วย PostgresSaver.fromConnString(...) จาก connection string ที่รับเข้ามา");
    }
    if (/postgres(?:ql)?:\/\//.test(source)) {
      fail("ห้ามเขียนที่อยู่ฐานข้อมูลตายตัวในฟังก์ชัน: ต้องใช้ connString ที่รับเข้ามา");
    }
    if (!/\bPostgresSaver\s*\.\s*fromConnString\s*\(\s*connString\b/.test(source)) {
      fail("ต้องส่ง connString ที่รับเข้ามาให้ fromConnString ไม่ใช่ค่าตายตัวหรือค่าจากที่อื่น");
    }
    if (!/\bawait\s+[^;\n]*\.setup\s*\(/.test(source)) {
      fail("ต้อง await setup() ให้เสร็จก่อนคืน saver ไม่งั้นตารางอาจยังไม่พร้อม");
    }

    // ---------- ใช้ saver จริงกับ agent: thread เดิมต้องจำได้ ----------
    const thread = `check-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const first = await lesson.makeAgent(saver).invoke(
      { messages: [{ role: "user", content: "ฉันชื่อมะลิ" }] },
      { configurable: { thread_id: thread } },
    );
    expectString(lesson.lastText(first), "คำตอบรอบแรก");

    const second = await lesson.makeAgent(saver).invoke(
      { messages: [{ role: "user", content: "ฉันชื่ออะไร" }] },
      { configurable: { thread_id: thread } },
    );
    const answer = lesson.lastText(second);
    expectString(answer, "คำตอบหลังสร้าง agent ใหม่");
    if (!answer.includes("มะลิ")) {
      fail("agent ตัวใหม่ใน thread เดิมต้องจำได้ว่าผู้ใช้ชื่อมะลิ แต่คำตอบไม่ได้พูดถึงมะลิ");
    }
  } finally {
    if (saver instanceof PostgresSaver) await saver.end().catch(() => {});
    await client.query(DROP_TABLES).catch(() => {});
    await client.end().catch(() => {});
  }
});
