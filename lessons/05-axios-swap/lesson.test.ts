// ตัวตรวจของบท 05: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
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

const TOKENME_URL = "https://api.tokenme.limited/api/v1/chat/completions";
const TOKENME_MODEL = "deepseek-ai/deepseek-v4.1-flash-1017";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "qwen/qwen3.8-27b";
const FIELDS = ["url", "model", "apiKey"];

exercise(1, "สร้าง Provider ของ TokenMe", async () => {
  // เรียกก่อนหนึ่งครั้ง: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const provider: unknown = lesson.tokenmeProvider();

  if (typeof provider !== "object" || provider === null || Array.isArray(provider)) {
    fail("tokenmeProvider ต้องคืน object ที่มี url, model และ apiKey");
  }
  const fields = provider as Record<string, unknown>;

  // รูปร่างก่อน: Provider มีสามช่องพอดี ไม่ขาดไม่เกิน
  for (const name of FIELDS) {
    if (!(name in fields)) fail(`Provider ขาด field "${name}"`);
  }
  for (const name of Object.keys(fields)) {
    if (!FIELDS.includes(name)) fail(`Provider มี field "${name}" เกินมา: เก็บแค่ url, model และ apiKey`);
  }

  // ค่าของแต่ละช่อง — ตรวจจากข้อมูลล้วน ยังไม่เรียก API
  if (typeof fields.url !== "string") fail(`url ต้องเป็นข้อความ (string) แต่ได้ ${typeof fields.url}`);
  if (fields.url === GROQ_URL) fail("ยังเป็น URL ของ Groq");
  expectEqual(fields.url, TOKENME_URL, "url ของ TokenMe");

  if (typeof fields.model !== "string") fail(`model ต้องเป็นข้อความ (string) แต่ได้ ${typeof fields.model}`);
  if (fields.model === GROQ_MODEL) fail("ยังเป็นโมเดลของ Groq");
  expectEqual(fields.model, TOKENME_MODEL, "model ของ TokenMe");

  const tokenmeKey = process.env.TOKENME_API_KEY;
  if (!tokenmeKey) fail("ไม่พบ TOKENME_API_KEY ใน .env: บทนี้ต้องใช้ key ของ TokenMe");
  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey !== undefined && fields.apiKey === groqKey) fail("ใช้ key ของ Groq อยู่");
  if (fields.apiKey === undefined) fail("apiKey เป็น undefined: อ่านจาก process.env.TOKENME_API_KEY");
  expectString(fields.apiKey, "apiKey ของ TokenMe");
  if (fields.apiKey !== tokenmeKey) fail("apiKey ต้องอ่านจาก process.env.TOKENME_API_KEY ไม่ใช่ค่าที่พิมพ์ใส่ไว้");

  // รูปแบบของโค้ด: key ต้องมาจาก environment ตอนรัน ไม่ใช่ค่าจริงที่แปะไว้ในไฟล์
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (source.includes(tokenmeKey)) fail("ห้ามพิมพ์ key จริงลงในโค้ด: อ่านจาก process.env.TOKENME_API_KEY");
  if (!source.includes("TOKENME_API_KEY")) fail("ต้องอ่าน key จาก process.env.TOKENME_API_KEY");

  // สุดท้ายยิงจริงหนึ่งครั้งที่ TokenMe: Provider ที่สร้างต้องใช้กับ API ได้
  const answer = await lesson.askChat(
    { url: fields.url, model: fields.model, apiKey: fields.apiKey as string },
    "ตอบคำเดียวว่า ok",
  );
  expectString(answer, "คำตอบจาก TokenMe");
});
