// บทที่ 24: นิยามเครื่องมือ
// ฝึกห่อฟังก์ชันธรรมดาให้เป็นเครื่องมือ (tool) ที่มีชื่อ คำอธิบาย และ schema ของค่าที่รับเข้า
//
// โมเดลไม่เห็นโค้ดของเรา เห็นแค่ชื่อ คำอธิบาย และรูปร่างของค่าที่เราเปิดให้มันส่งเข้ามา
// tool() จาก @langchain/core/tools ห่อฟังก์ชันหนึ่งตัวให้เป็นเครื่องมือที่เรียกใช้ได้ด้วย .invoke
// name ใช้แยกเครื่องมือแต่ละตัว description บอกว่าเครื่องมือทำอะไร ส่วน schema (zod) บอกว่าต้องส่งค่าอะไรเข้ามา
// บทนี้ยังไม่ให้โมเดลเรียกเครื่องมือ: เรานิยามเสร็จแล้วเรียกเองด้วย .invoke เพื่อดูว่ามันทำงานอย่างไร
//
// วิธีรัน: pnpm lesson 24

import { tool } from "@langchain/core/tools";
import { z } from "zod";

export async function example() {
  const getTime = tool(async () => new Date().toISOString(), {
    name: "get_time",
    description: "บอกเวลาปัจจุบันของเครื่อง ในรูปแบบ ISO",
    schema: z.object({}),
  });

  console.log("เรียก get_time →", await getTime.invoke({}));
  console.log("ชื่อเครื่องมือ →", getTime.name);
  console.log("คำอธิบาย →", getTime.description);
}

// ข้อ 1: สร้าง addTool เป็นเครื่องมือชื่อ "add" สำหรับบวกเลขสองจำนวน a กับ b แล้วคืนผลรวมเป็นข้อความ
// แนวทาง: ห่อฟังก์ชัน async ด้วย tool(...) แล้วใส่ name กับ description ให้ครบ; schema เป็น z.object ที่มี a กับ b เป็น number พร้อม .describe() ทุกตัว และฟังก์ชันรับ object ที่มี field a กับ b แล้วคืนผลรวม
export const addTool = tool(
  async ({ a, b }) => String(a + b),
  {
    name: "add",
    description: "บวกเลขสองจำนวน",
    schema: z.object({
      a: z.number().describe("จำนวนแรก"),
      b: z.number().describe("จำนวนที่สอง"),
    }),
  },
);
