// ตัวตรวจของบท 06: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { createServer, type Server } from "node:http";
import { fileURLToPath } from "node:url";
import {
  exercise,
  expectEqual,
  expectString,
  fail,
  readSource,
  exerciseSource,
  stripComments,
  TodoError,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));

type FakeServer = { base: string; calls: Map<string, number>; close: () => Promise<void> };

/** เซิร์ฟเวอร์ปลอมในเครื่อง: /ok/<ชื่อ> ตอบ 200 แบบ OpenAI, /bad/<ชื่อ> ตอบ 401 และนับจำนวนครั้งที่แต่ละชื่อถูกเรียก */
function startFakeServer(): Promise<FakeServer> {
  const calls = new Map<string, number>();
  const server: Server = createServer((req, res) => {
    const parts = (req.url ?? "/").split("/");
    const kind = parts[1];
    const name = parts[2] ?? "";
    calls.set(name, (calls.get(name) ?? 0) + 1);
    req.on("end", () => {
      if (kind === "ok") {
        res.writeHead(200, { "Content-Type": "application/json", Connection: "close" });
        res.end(JSON.stringify({ choices: [{ message: { content: `ok-${name}` } }] }));
      } else {
        res.writeHead(401, { "Content-Type": "application/json", Connection: "close" });
        res.end(JSON.stringify({ error: { message: "key ไม่ถูกต้อง" } }));
      }
    });
    req.resume();
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address === null || typeof address === "string") {
        reject(new Error("เปิดเซิร์ฟเวอร์ปลอมไม่ได้"));
        return;
      }
      resolve({
        base: `http://127.0.0.1:${address.port}`,
        calls,
        close: () =>
          new Promise<void>((done) => {
            // ให้คำขอที่ค้างอยู่ได้ปิดตัวเองก่อน กัน error ที่หลุดมาจากโค้ดที่ลืม await
            setTimeout(() => {
              server.closeAllConnections();
              server.close(() => done());
            }, 30);
          }),
      });
    });
  });
}

/** Provider ปลอม: ok = false ทำให้เซิร์ฟเวอร์ตอบ 401 */
function fake(base: string, name: string, ok = true): lesson.Provider {
  return { name, url: `${base}/${ok ? "ok" : "bad"}/${name}`, model: `model-${name}`, apiKey: `key-${name}` };
}

type Attempt = { ok: true; value: unknown } | { ok: false; message: string };

/** เรียกฟังก์ชันของผู้เรียน: TodoError ต้องหลุดออกไปเพื่อให้ผลเป็น 📝 */
async function ask(providers: lesson.Provider[], question: string): Promise<Attempt> {
  try {
    return { ok: true, value: await lesson.askWithFallback(providers, question) };
  } catch (error) {
    if (error instanceof TodoError) throw error;
    return { ok: false, message: String((error as Error)?.message ?? error) };
  }
}

/** FallbackResult: มี text กับ usedProvider เท่านั้น และเป็นข้อความทั้งคู่ */
function asResult(value: unknown, label: string): { text: string; usedProvider: string } {
  if (value === undefined) {
    fail(`${label} เป็น undefined: forEach(async …) ไม่รอผลและไม่คืนค่า ให้ใช้ for...of กับ await`);
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(`${label} ต้องเป็น object ที่มี text กับ usedProvider`);
  }
  const result = value as Record<string, unknown>;
  for (const key of Object.keys(result)) {
    if (key !== "text" && key !== "usedProvider") {
      fail(`${label} มี property "${key}" เกินมา: FallbackResult มีแค่ text กับ usedProvider`);
    }
  }
  if (typeof result.text !== "string") fail(`${label}.text ต้องเป็นข้อความ (string) แต่ได้ ${typeof result.text}`);
  if (typeof result.usedProvider !== "string") fail(`${label}.usedProvider ต้องเป็นชื่อ (string) แต่ได้ ${typeof result.usedProvider}`);
  return { text: result.text, usedProvider: result.usedProvider };
}

exercise(1, "ลองผู้ให้บริการตามลำดับจนกว่าจะมีรายที่ตอบได้", async () => {
  const server = await startFakeServer();
  try {
    // เรียกก่อนเป็นอันดับแรก: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
    const solo = await ask([fake(server.base, "solo")], "hi");
    if (!solo.ok) fail(`ผู้ให้บริการที่ดีตัวเดียวต้องตอบได้ แต่ฟังก์ชันโยน error: ${solo.message}`);
    const first = asResult(solo.value, "ผลลัพธ์ของผู้ให้บริการตัวแรก");
    expectEqual(first.usedProvider, "solo", "usedProvider ของผู้ให้บริการตัวแรก");
    expectEqual(first.text, "ok-solo", "text ของผู้ให้บริการตัวแรก");

    // ตัวแรกพัง ตัวที่สองต้องถูกเรียก และตัวที่สามหลังผู้ชนะต้องไม่ถูกเรียกเลย
    const second = await ask(
      [fake(server.base, "p1", false), fake(server.base, "p2"), fake(server.base, "p3")],
      "hi",
    );
    if (!second.ok) fail(`ตัวแรกพังแล้วต้องลองตัวถัดไป ไม่ใช่โยน error ออกมา (ได้: ${second.message})`);
    const fallback = asResult(second.value, "ผลลัพธ์เมื่อตัวแรกพัง");
    expectEqual(server.calls.get("p1") ?? 0, 1, "จำนวนครั้งที่เรียกผู้ให้บริการตัวแรก");
    expectEqual(server.calls.get("p3") ?? 0, 0, "จำนวนครั้งที่เรียกผู้ให้บริการหลังตัวที่ตอบ");
    expectEqual(fallback.usedProvider, "p2", "ผู้ให้บริการที่ตอบเมื่อตัวแรกพัง");
    expectEqual(fallback.text, "ok-p2", "text เมื่อตัวแรกพัง");

    // สองตัวแรกพัง ตัวที่สามต้องถูกเรียก: พิสูจน์ว่าไล่ทั้งรายการ ไม่ใช่แค่สองตัวแรก
    const third = await ask(
      [fake(server.base, "q1", false), fake(server.base, "q2", false), fake(server.base, "q3")],
      "hi",
    );
    if (!third.ok) fail(`ตัวแรกกับตัวที่สองพัง ตัวที่สามต้องถูกเรียก แต่ฟังก์ชันโยน error: ${third.message}`);
    expectEqual(asResult(third.value, "ผลลัพธ์เมื่อสองตัวแรกพัง").usedProvider, "q3", "ผู้ให้บริการที่ตอบเมื่อสองตัวแรกพัง");

    // พังหมด: ต้องโยน error ข้อความตายตัว ไม่ใช่คืนผลลัพธ์ว่าง
    const none = await ask([fake(server.base, "r1", false), fake(server.base, "r2", false)], "hi");
    if (none.ok) fail('เมื่อทุก provider ล้มเหลว ต้องโยน error ข้อความ "ทุก provider ล้มเหลว" ไม่ใช่คืนผลลัพธ์');
    expectEqual(none.message, "ทุก provider ล้มเหลว", "ข้อความของ error เมื่อทุก provider ล้มเหลว");
    expectEqual(server.calls.get("r1") ?? 0, 1, "จำนวนครั้งที่เรียกผู้ให้บริการตัวแรกเมื่อพังหมด");
    expectEqual(server.calls.get("r2") ?? 0, 1, "จำนวนครั้งที่เรียกผู้ให้บริการตัวที่สองเมื่อพังหมด");

    // รูปแบบของโค้ด: ต้องไล่ทีละตัวด้วยการวน และมี try/catch ครอบการเรียก
    const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1));
    if (!/\b(?:for|while)\b/.test(source) && !/\bforEach\b/.test(source)) {
      fail("ต้องไล่ผู้ให้บริการทีละตัวด้วยการวน (for/while/forEach) ไม่ใช่เขียน try ซ้อนกันแบบตัวอย่าง");
    }
    if (!/\btry\b/.test(source)) fail("ต้องเรียก askChat ใน try เพื่อดักตอนผู้ให้บริการนั้นล้มเหลว");
    if (!/\bcatch\b/.test(source)) fail("ต้องมี catch รับ error ของผู้ให้บริการที่ล้มเหลว");

    // สุดท้ายยิงจริงหนึ่งครั้ง: key ของ Groq ตัวแรกผิด ต้องข้ามไปตัวที่สองที่ key ถูก
    if (!process.env.GROQ_API_KEY) fail("ไม่พบ GROQ_API_KEY ใน .env: บทนี้ต้องใช้ key ของ Groq");
    const real = await ask([{ ...lesson.groq, apiKey: "gsk_wrong_key" }, lesson.groq], "ตอบคำเดียวว่า ok");
    if (!real.ok) {
      if (real.message.includes("429")) fail("API ตอบ 429 (เกิน limit) ไม่ใช่ความผิดของคุณ รอ 1 นาทีแล้วรันใหม่");
      fail(`Groq ตัวแรกที่ key ผิดต้องถูกข้ามไป แต่ฟังก์ชันโยน error: ${real.message}`);
    }
    const answer = asResult(real.value, "ผลลัพธ์จากการเรียกจริง");
    expectEqual(answer.usedProvider, "groq", "ผู้ให้บริการที่ตอบจริงเมื่อตัวแรก key ผิด");
    expectString(answer.text, "คำตอบจาก Groq");
  } finally {
    await server.close();
  }
});
