// บทที่ 05: เปลี่ยนไปเรียก TokenMe
// ฝึกเปลี่ยนผู้ให้บริการ: แก้แค่ url, model และ key ที่ส่งไป
//
// TokenMe พูดภาษาเดียวกับ Groq: รูปแบบ JSON ของคำขอและคำตอบเหมือนกันทุกช่อง
// โค้ดที่ยิง HTTP จึงไม่ต้องเปลี่ยน — เปลี่ยนแค่ว่าไปที่ไหน ใช้โมเดลอะไร และใช้ key ของใคร
// ทั้งสามอย่างรวมอยู่ใน object เดียวชื่อ Provider แล้วส่งให้ askChat()
// สลับค่ายจึงเท่ากับส่ง Provider อีกตัวเข้าไป โดยไม่ต้องแตะโค้ดที่เหลือ
//
// TokenMe วางตัวอย่างการเรียกไว้แบบนี้ — อ่านแล้วแปลเป็น Provider ด้านล่าง:
//   curl https://api.tokenme.limited/api/v1/chat/completions \
//     -H "Authorization: Bearer $TOKENME_API_KEY" \
//     -H "Content-Type: application/json" \
//     -d '{"model":"deepseek-ai/deepseek-v4.1-flash-1017","messages":[{"role":"user","content":"Hello"}]}'
//
// วิธีรัน: pnpm lesson 05

import axios from "axios";

// ผู้ให้บริการหนึ่งราย: ปลายทาง (url) ชื่อโมเดล (model) และ key (apiKey)
export type Provider = { url: string; model: string; apiKey: string | undefined };

// ให้มาแล้ว: ฟังก์ชันเดียวที่ใช้ได้กับทุกค่าย — ยิงคำถามไปตาม Provider แล้วคืนเฉพาะข้อความที่โมเดลตอบ
// max_tokens 500 เพราะโมเดลของ TokenMe เป็น reasoning model: ตั้งต่ำกว่านี้มันจะคิดจนหมดโควตาแล้วได้ content ว่าง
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

// ให้มาแล้ว: Provider ของ Groq (ค่าเดิมของบทก่อนๆ ที่เอามารวมไว้ที่เดียว)
export const groq: Provider = {
  url: "https://api.groq.com/openai/v1/chat/completions",
  model: "qwen/qwen3.8-27b",
  apiKey: process.env.GROQ_API_KEY,
};

export async function example() {
  // เปลี่ยนค่ายไม่ต้องแก้ askChat: ส่ง Provider ตัวอื่นเข้าไปก็พอ
  const answer = await askChat(groq, "แนะนำตัวเองสั้นๆ 1 ประโยค");
  console.log("Groq →", answer);
}

// ข้อ 1: เขียน tokenmeProvider() ให้คืน Provider ของ TokenMe
// แนวทาง: เทียบ Provider ของ Groq ทีละช่องกับ curl ด้านบน — ปลายทางอยู่ในบรรทัดแรก โมเดลอยู่ใน -d และ key อยู่ใน header
export function tokenmeProvider(): Provider {
  return {
    url: "https://api.tokenme.limited/api/v1/chat/completions",
    model: "deepseek-ai/deepseek-v4.1-flash-1017",
    apiKey: process.env.TOKENME_API_KEY,
  };
}
