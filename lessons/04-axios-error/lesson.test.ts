// ตัวตรวจของบท 04: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { AxiosError, type AxiosResponse } from "axios";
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

/** เทียบผลลัพธ์แบบ JSON โดยไม่สนลำดับ property: ต้องมี property ครบและไม่มีเกิน */
function asJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(asJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const body = Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${asJson(record[key])}`)
      .join(",");
    return `{${body}}`;
  }
  return JSON.stringify(value) ?? "undefined";
}

/** error แบบที่ axios โยนเมื่อเซิร์ฟเวอร์ตอบ non-2xx — สร้างเอง ไม่เรียก API */
function httpError(status: number): AxiosError {
  const response = { status } as AxiosResponse;
  return new AxiosError(`ตอบกลับ ${status}`, AxiosError.ERR_BAD_REQUEST, undefined, undefined, response);
}

/** ทุกครั้งที่เรียก safeAsk ต้องผ่านทางนี้: error ที่หลุดออกมาคือผู้เรียนยังไม่ได้ดักไว้ */
async function ask(run: () => Promise<string>): Promise<unknown> {
  try {
    return await lesson.safeAsk(run);
  } catch (error) {
    if (error instanceof TodoError) throw error;
    fail("safeAsk ปล่อย error หลุดออกมา: ส่วนที่เรียก run() ต้องอยู่ใน try และต้องรอ (await) ก่อนจะ return");
  }
}

function expectResult(actual: unknown, expected: unknown, hint: string): void {
  if (asJson(actual) === asJson(expected)) return;
  fail(`${hint}: ได้ ${asJson(actual)} แต่ควรได้ ${asJson(expected)}`);
}

exercise(1, "ห่อการเรียกที่อาจล้มเหลวให้คืนผลลัพธ์แทนการโยน error", async () => {
  // เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
  const success = await ask(async () => "สวัสดี");
  if (typeof success === "string") {
    fail("safeAsk คืนข้อความของ run() ออกมาตรงๆ: ต้อง await run() ใน try แล้วห่อผลด้วย { ok: true, text }");
  }
  const text = (success as { text?: unknown } | null)?.text;
  if (typeof text !== "string") {
    fail("เมื่อ run() สำเร็จ ต้องมี text เป็นข้อความที่ได้จาก run() (await ให้เสร็จก่อนแล้วค่อยห่อผล)");
  }
  expectResult(success, { ok: true, text: "สวัสดี" }, "เมื่อ run() สำเร็จ ต้องคืน ok: true พร้อม text ที่ run() คืนมา");

  // error จาก axios ที่มี response: status ต้องมาจาก error.response
  expectResult(
    await ask(() => Promise.reject(httpError(429))),
    { ok: false, status: 429 },
    "status ต้องเป็นตัวเลขที่อ่านจาก error.response ของ error ที่ถูกโยนมา (กรณีนี้ 429)",
  );
  expectResult(
    await ask(() => Promise.reject(httpError(500))),
    { ok: false, status: 500 },
    "status ต้องเป็นตัวเลขที่อ่านจาก error.response ของ error ที่ถูกโยนมา (กรณีนี้ 500)",
  );

  // error ที่ไม่มี response เลย (ไม่ใช่ AxiosError): status ต้องเป็น 0
  expectResult(
    await ask(() => Promise.reject(new Error("boom"))),
    { ok: false, status: 0 },
    "error ที่ไม่มี response (เช่น Error ธรรมดา) ต้องได้ status 0 — status ของ HTTP อยู่ใน error.response",
  );

  // ตรวจรูปแบบโค้ด: ต้องมี try/catch จริง และห้ามเขียน status ตายตัว
  const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
  if (!/\btry\b/.test(source)) fail("ต้องเรียก run() ใน try เพื่อดัก error ที่มันอาจโยนออกมา");
  if (!/\bcatch\b/.test(source)) fail("ต้องมี catch รับ error จาก try ไม่ปล่อยให้หลุดออกไป");
  const hardcoded = source.match(/\b(?:401|429|500)\b/);
  if (hardcoded) fail(`ห้ามเขียน ${hardcoded[0]} ตายตัวในโค้ด: status ต้องอ่านจาก error.response ของ error ที่ถูกโยนมา`);

  // สุดท้ายยิงจริงหนึ่งครั้งด้วย key ผิด: เซิร์ฟเวอร์ตอบ 401
  const real = await ask(() => lesson.callGroq("gsk_wrong_key", "hi"));
  const status = (real as { status?: unknown } | null)?.status;
  if (status === 429) {
    fail("API ตอบ 429 (เกิน limit) แทนที่จะเป็น 401 ไม่ใช่ความผิดของคุณ รอ 1 นาทีแล้วรันใหม่");
  }
  expectResult(real, { ok: false, status: 401 }, "การเรียกด้วย key ผิดต้องคืน ok: false และ status 401");
});
