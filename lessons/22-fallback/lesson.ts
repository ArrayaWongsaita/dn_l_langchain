// บทที่ 22: สำรองเมื่อมีปัญหา
// ฝึกใช้ .withFallbacks ให้ LangChain ลองตัวสำรองให้เองเมื่อโมเดลหลักพัง
//
// บทที่ 06 เราลอง Groq ก่อน แล้วค่อยเรียก TokenMe เองด้วย try/catch
// LangChain มีเมธอดที่ห่อโมเดลหลักกับรายการตัวสำรองไว้ด้วยกัน
// ตอน invoke โมเดลหลักจะถูกเรียกก่อน ถ้ามันโยน error จะลองตัวถัดไปตามลำดับ
// ผู้เรียกใช้จึงได้คำตอบกลับมาโดยไม่ต้องเขียน try/catch เอง
//
// วิธีรัน: pnpm lesson 22

import type { Runnable } from "@langchain/core/runnables";
import { ChatGroq } from "@langchain/groq";
import { ChatOpenAI } from "@langchain/openai";
import { todo } from "../../src/lib/lesson.ts";

// ให้มาแล้ว: ผลของบทที่ 21 — โมเดลหลักของคอร์สกับโมเดลสำรองอีกค่าย
export const groq = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 100 });
export const tokenme = new ChatOpenAI({
  model: "deepseek-ai/deepseek-v4.1-flash-1017",
  apiKey: process.env.TOKENME_API_KEY,
  maxTokens: 500,
  configuration: { baseURL: "https://api.tokenme.limited/api/v1" },
});

// ให้มาแล้ว: Groq ตัวเดียวกันแต่ใส่ key ผิด ใช้จำลองค่ายหลักที่ใช้ไม่ได้
export const brokenGroq = new ChatGroq({
  model: "qwen/qwen3.8-27b",
  maxTokens: 100,
  apiKey: "gsk_wrong_key",
});

export async function example() {
  const question = "ตอบคำเดียวว่า ok";

  // ตัวหลักพัง: เรียกตรงๆ จะได้ error ออกมา
  try {
    await brokenGroq.invoke(question);
    console.log("brokenGroq ตอบได้ ทั้งที่ควรพัง");
  } catch (error) {
    const message = String((error as Error)?.message ?? error).split("\n")[0];
    console.log("brokenGroq พัง →", message);
  }

  // ห่อด้วยตัวสำรอง: ตัวหลักพังแล้ว LangChain จะลอง TokenMe ให้เอง
  const answer = await brokenGroq.withFallbacks({ fallbacks: [tokenme] }).invoke(question);
  console.log("ตัวสำรองตอบ →", answer.content);
}

// ข้อ 1: เขียน makeResilient(primary, backup) ให้คืน runnable ที่ลอง primary ก่อน แล้วลอง backup เมื่อ primary พัง
// แนวทาง: ให้ primary เป็นตัวหลัก แล้วส่ง backup เข้าไปเป็นรายการตัวสำรองของมัน — ไม่ต้องเขียน try/catch เอง
export function makeResilient(primary: ChatGroq, backup: ChatOpenAI): Runnable {
  // 👉 เขียนโค้ดใต้บรรทัดนี้ (แล้วลบ return todo() ออก)
  return todo();
}
