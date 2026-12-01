// บทที่ 06: ลอง Groq ก่อน พังแล้วลอง TokenMe
// ฝึกทำตัวสำรอง: ผู้ใช้ถามครั้งเดียวแล้วได้คำตอบ แม้ค่ายแรกที่ลองจะใช้ไม่ได้
//
// บทที่แล้วเราเจอ error ตอน key ผิด แล้วต้องเปลี่ยนไปเรียกอีกค่ายด้วยมือ
// ผู้ใช้ไม่ควรต้องรู้ว่าค่ายไหนพัง — โค้ดควรลองค่ายถัดไปให้เอง
// ผลลัพธ์จึงต้องบอกด้วยว่าค่ายไหนตอบ เพื่อให้ตรวจย้อนหลังได้
//
// วิธีรัน: pnpm lesson 06

import axios from "axios";

// ให้มาแล้ว: ผู้ให้บริการหนึ่งราย — บทนี้เพิ่ม name เพื่อบอกว่าใครตอบ
export type Provider = { name: string; url: string; model: string; apiKey: string | undefined };

// ให้มาแล้ว: คำตอบของบทที่ 05 — ถ้าเรียกไม่สำเร็จ ฟังก์ชันนี้โยน error ออกมา
export async function askChat(provider: Provider, question: string): Promise<string> {
  const response = await axios.post(
    provider.url,
    {
      model: provider.model,
      messages: [{ role: "user", content: question }],
      max_tokens: 500,
    },
    {
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
      },
    },
  );
  return response.data.choices[0].message.content;
}

// ให้มาแล้ว: ผู้ให้บริการสองค่ายที่เรามี key อยู่
export const groq: Provider = {
  name: "groq",
  url: "https://api.groq.com/openai/v1/chat/completions",
  model: "qwen/qwen3.8-27b",
  apiKey: process.env.GROQ_API_KEY,
};

export const tokenme: Provider = {
  name: "tokenme",
  url: "https://api.tokenme.limited/api/v1/chat/completions",
  model: "deepseek-ai/deepseek-v4.1-flash-1017",
  apiKey: process.env.TOKENME_API_KEY,
};

// ให้มาแล้ว: ผลของคำถามหนึ่งครั้ง — ข้อความที่ได้ กับชื่อผู้ให้บริการที่ตอบ
export type FallbackResult = { text: string; usedProvider: string };

export async function example() {
  const brokenGroq: Provider = { ...groq, apiKey: "gsk_wrong_key" };
  // สองค่ายเขียนได้ด้วย try ซ้อนกันสองชั้น แต่พอมีค่ายที่สามก็ต้องซ้อนเพิ่มอีกชั้น
  // ข้อนี้จึงให้เขียนแบบที่ใช้ได้กับทุกจำนวนค่าย
  try {
    const text = await askChat(brokenGroq, "ตอบสั้นๆ: ฟ้าสีอะไร");
    console.log("groq ตอบ →", text);
  } catch {
    try {
      const text = await askChat(tokenme, "ตอบสั้นๆ: ฟ้าสีอะไร");
      console.log("tokenme ตอบ →", text);
    } catch {
      console.log("ทั้งสองค่ายล้มเหลว");
    }
  }
}

// ข้อ 1: เขียน askWithFallback(providers, question) ให้ลองผู้ให้บริการตามลำดับ แล้วคืนผลของรายแรกที่ตอบได้
// ถ้าลองครบทุกตัวแล้วยังพังหมด ให้โยน error ใหม่ที่ข้อความ "ทุก provider ล้มเหลว"
// แนวทาง: วน providers ด้วย for...of ครอบ askChat ด้วย try/catch — จำรายแรกที่ตอบได้แล้วคืนผลของรายนั้นทันที รายที่พังให้ข้ามไป; ถ้าจบ loop แล้วยังไม่สำเร็จ ให้โยน error
export async function askWithFallback(providers: Provider[], question: string): Promise<FallbackResult> {
  for (const provider of providers) {
    try {
      const text = await askChat(provider, question);
      return { text, usedProvider: provider.name };
    } catch {
      // ค่ายนี้ใช้ไม่ได้ ลองค่ายถัดไป
    }
  }
  throw new Error("ทุก provider ล้มเหลว");
}
