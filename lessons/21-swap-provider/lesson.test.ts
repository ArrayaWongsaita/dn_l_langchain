// ตัวตรวจของบท 21: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { ChatGroq } from "@langchain/groq";
import { ChatOpenAI } from "@langchain/openai";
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
const TOKENME_BASE_URL = "https://api.tokenme.limited/api/v1";
const TOKENME_MODEL = "deepseek-ai/deepseek-v4.1-flash-1017";

exercise(1, "สร้างโมเดลของ TokenMe ด้วย ChatOpenAI", async () => {
  // เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  // ถ้าโค้ดพังระหว่างเรียก ให้จำ error ไว้ก่อนแล้วตรวจรูปแบบให้จบ จะได้บอกจุดที่ผิดชัดๆ
  let model: unknown = undefined;
  let callError: unknown;
  try {
    model = lesson.makeTokenmeModel();
  } catch (error) {
    if (error instanceof TodoError) throw error;
    callError = error;
  }

  // ---------- ตรวจรูปแบบของโค้ดในข้อ (ไม่เรียก API) ----------
  // exerciseSource เริ่มกลางบรรทัดคอมเมนต์ของโจทย์ จึงตัดบรรทัดแรกออกก่อน แล้วจึงตัดคอมเมนต์ที่เหลือ
  const block = exerciseSource(readSource(LESSON_FILE), 1);
  const firstLineEnd = block.indexOf("\n");
  const source = stripComments(firstLineEnd < 0 ? block : block.slice(firstLineEnd + 1));

  if (/\bnew\s+ChatGroq\s*\(/.test(source)) {
    fail("ยังเป็นโมเดลของ Groq: ต้องสร้างด้วย new ChatOpenAI จาก @langchain/openai");
  }
  if (!/\bnew\s+ChatOpenAI\s*\(/.test(source)) {
    fail("ต้องสร้างโมเดลด้วย new ChatOpenAI(...) จาก @langchain/openai");
  }
  if (!/\bconfiguration\s*:/.test(source)) {
    fail("ต้องบอกปลายทางของ TokenMe ในตัวเลือก configuration");
  }
  if (!/\bbaseURL\s*:/.test(source)) {
    fail("ชื่อตัวเลือกต้องเป็น baseURL (ตัว U ใหญ่) ใน configuration");
  }
  const fromEnv =
    /process\.env\s*\.\s*TOKENME_API_KEY/.test(source) ||
    /process\.env\s*\[\s*["']TOKENME_API_KEY["']\s*\]/.test(source);
  if (!fromEnv) {
    fail("key ต้องอ่านจาก process.env.TOKENME_API_KEY ไม่ใช่พิมพ์ค่าลงในโค้ด");
  }
  const envKey = process.env.TOKENME_API_KEY;
  if (envKey && source.includes(envKey)) {
    fail("ห้ามพิมพ์ key จริงลงในโค้ด: ให้อ่านจาก process.env.TOKENME_API_KEY");
  }

  if (callError) throw callError;

  // ---------- ตรวจค่าของโมเดลที่ได้ ----------
  if (!(model instanceof ChatOpenAI)) {
    if (model instanceof ChatGroq) fail("ยังเป็นโมเดลของ Groq: ต้องคืน ChatOpenAI ที่ชี้ไปที่ TokenMe");
    const got = model === null ? "null" : typeof model;
    fail(`makeTokenmeModel ต้องคืน instance ของ ChatOpenAI แต่ได้ ${got}`);
  }

  if (model.model !== TOKENME_MODEL) {
    fail(`ชื่อโมเดลยังไม่ใช่ของ TokenMe: ต้องเป็น ${TOKENME_MODEL} แต่ได้ ${JSON.stringify(model.model)}`);
  }

  if (typeof model.maxTokens !== "number" || model.maxTokens < 500) {
    fail("maxTokens ต้องอย่างน้อย 500 เพราะโมเดลของ TokenMe เป็น reasoning model (ต่ำกว่านี้ content จะว่าง)");
  }

  const apiKey: unknown = model.apiKey;
  if (typeof apiKey !== "string") {
    fail("key ต้องเป็นข้อความที่อ่านจาก process.env.TOKENME_API_KEY");
  }
  if (envKey && apiKey !== envKey) {
    fail("key ไม่ใช่ของ TokenMe: ต้องอ่านจาก process.env.TOKENME_API_KEY");
  }

  // ที่เก็บ base URL จริงของ ChatOpenAI คือ clientConfig.baseURL (ค่าจาก configuration ถูกคัดลอกมาที่นี่)
  const baseURL: unknown = model.clientConfig?.baseURL;
  const normalized = typeof baseURL === "string" ? baseURL.replace(/\/+$/, "") : undefined;
  if (normalized !== TOKENME_BASE_URL) {
    if (normalized === undefined) {
      fail("base URL ไม่ถูก: ยังไม่ได้ตั้ง — ต้องตั้ง baseURL ใน configuration ให้ลงท้ายด้วย /api/v1 (ไลบรารีจะต่อ /chat/completions ให้เอง)");
    }
    fail(`base URL ไม่ถูก: ได้ ${normalized} — ต้องลงท้ายด้วย /api/v1 (ไลบรารีจะต่อ /chat/completions ให้เอง)`);
  }

  // ---------- ยิงจริงหนึ่งครั้ง: โมเดลของ TokenMe ต้องตอบเป็นข้อความได้ ----------
  const answer = await lesson.textOf(model, "ตอบคำเดียวว่า ok");
  expectString(answer, "คำตอบจาก TokenMe");
});
