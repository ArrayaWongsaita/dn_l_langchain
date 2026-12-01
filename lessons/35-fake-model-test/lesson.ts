// บทที่ 35: เทสต์ agent โดยไม่เรียก API
// ฝึกเขียนสคริปต์คำตอบให้โมเดลปลอม แล้วใช้มันเทสต์ agent ที่เรียกเครื่องมือ
//
// เทสต์ที่เรียกโมเดลจริงช้า เสียเงิน และได้คำตอบไม่เหมือนเดิมทุกครั้ง
// โมเดลปลอม (fake chat model) ตอบตามข้อความที่เราเตรียมไว้ทีละข้อความ โดยไม่มีการเรียกเครือข่าย
// agent มองโมเดลปลอมเป็นโมเดลจริง: ยังเรียก bindTools และอ่าน tool_calls แล้วรันเครื่องมือให้เหมือนเดิม
// เราจึงเขียนสคริปต์แบบนี้ในไฟล์เทสต์ (เช่น vitest) เพื่อตรวจว่า agent เรียกเครื่องมือถูกและใช้ผลลัพธ์ถูก
// ผลที่ได้คงที่ เร็ว และไม่ต้องใช้ key ของใคร
//
// วิธีรัน: pnpm lesson 35

import { createAgent, fakeModel } from "langchain";
import { AIMessage } from "@langchain/core/messages";
import { tool } from "@langchain/core/tools";
import { z } from "zod";

// ให้มาแล้ว: addTool คือคำตอบของบทที่ 24 — เครื่องมือบวกเลขสองจำนวน
export const addTool = tool(async ({ a, b }) => String(a + b), {
  name: "add",
  description: "บวกเลขสองจำนวน",
  schema: z.object({
    a: z.number().describe("จำนวนแรก"),
    b: z.number().describe("จำนวนที่สอง"),
  }),
});

// ให้มาแล้ว: สร้างโมเดลปลอมที่ตอบตามสคริปต์ทีละข้อความ (ตัวช่วย fakeModel มาจาก LangChain)
export function makeFakeModel(script: AIMessage[]) {
  const model = fakeModel();
  for (const message of script) model.respond(message);
  return model;
}

export async function example() {
  const agent = createAgent({
    model: makeFakeModel([
      new AIMessage({
        content: "",
        tool_calls: [{ name: "add", args: { a: 12, b: 30 }, id: "call_1" }],
      }),
      new AIMessage("ผลลัพธ์คือ 42"),
    ]),
    tools: [addTool],
  });

  const result = await agent.invoke({
    messages: [{ role: "user", content: "12 บวก 30 ได้เท่าไร" }],
  });

  for (const message of result.messages) {
    const text = typeof message.content === "string" ? message.content : "";
    const calls = AIMessage.isInstance(message) ? (message.tool_calls ?? []).map((call) => call.name) : [];
    const note = calls.length > 0 ? ` | เรียก ${calls.join(", ")}` : "";
    console.log(`${message.type}: ${text || "(ไม่มีข้อความ)"}${note}`);
  }
}

// ข้อ 1: เขียน makeScript(a, b) ให้คืนสคริปต์สองข้อความสำหรับ agent: ข้อความแรกเป็น AIMessage ที่ขอเรียกเครื่องมือ "add" ด้วย a กับ b พร้อม id ของการเรียก ข้อความที่สองเป็น AIMessage ธรรมดาที่มีผลบวกของ a กับ b อยู่ใน content
// แนวทาง: ข้อความแรกใส่ tool_calls หนึ่งรายการที่มีชื่อเครื่องมือ args เป็นตัวเลขสองตัวที่รับเข้ามา และ id ที่ไม่ว่าง ส่วนข้อความที่สองสร้างจากข้อความซึ่งคำนวณผลบวกเอง ไม่ใช่ค่าตายตัว
export function makeScript(a: number, b: number): AIMessage[] {
  return [
    new AIMessage({
      content: "",
      tool_calls: [{ name: "add", args: { a, b }, id: "call_1" }],
    }),
    new AIMessage(`ผลลัพธ์คือ ${a + b}`),
  ];
}
