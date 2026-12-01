// บทที่ 18: บอกรูปร่างข้อมูลด้วย zod
// ฝึกอธิบายรูปร่างของข้อมูลด้วย schema ของ zod แล้วตรวจข้อมูลจริงด้วย safeParse
//
// TypeScript ตรวจชนิดตอนเขียนโค้ด แต่ข้อมูลที่รับเข้ามาตอนรัน (เช่น JSON จาก API) ยังผิดรูปได้
// zod ให้เราสร้าง schema ที่บอกว่าข้อมูลต้องมี field อะไร ชนิดไหน และค่าอยู่ในช่วงใด
// z.object รวม field หลายตัว; z.string, z.number, z.enum กำหนดชนิดและค่าที่รับได้
// .describe() เก็บคำอธิบายของแต่ละ field ไว้ให้คนอ่าน (บทถัดไปจะส่งคำอธิบายนี้ให้โมเดล)
// safeParse ตรวจแล้วคืนผลโดยไม่โยน error: ดู .success ถ้า false อ่าน .error.issues
//
// วิธีรัน: pnpm lesson 18

import { z } from "zod";

export async function example() {
  const Person = z.object({
    name: z.string(),
    age: z.number(),
  });

  const good = Person.parse({ name: "นก", age: 30 });
  console.log("parse ข้อมูลถูกต้อง →", good);

  const bad = Person.safeParse({ name: "นก", age: "ยี่สิบ" });
  console.log("safeParse ข้อมูลผิด → success:", bad.success);
  if (!bad.success) {
    console.log("ปัญหาแรก →", bad.error.issues[0].message);
  }
}

// ข้อ 1: สร้าง schema ชื่อ ReviewSchema สำหรับผลการวิเคราะห์รีวิวสินค้า: sentiment เป็น "positive" | "negative" | "neutral", score เป็นจำนวนเต็ม 1–5, summary เป็นข้อความ และทุก field มี .describe() เป็นภาษาไทย
// แนวทาง: ใช้ z.object ครอบทั้งสาม field; sentiment ใช้ z.enum, score ใช้ z.number พร้อมจำกัดช่วงและจำนวนเต็ม, summary ใช้ z.string แล้วเติม .describe() ให้ทุกตัว
export const ReviewSchema = z.object({
  sentiment: z.enum(["positive", "negative", "neutral"]).describe("ความรู้สึกของรีวิว: positive (ชอบ), negative (ไม่ชอบ) หรือ neutral (เฉยๆ)"),
  score: z.number().int().min(1).max(5).describe("คะแนนความพอใจ เป็นจำนวนเต็มตั้งแต่ 1 ถึง 5"),
  summary: z.string().describe("สรุปเนื้อหารีวิวสั้นๆ เป็นข้อความ"),
});
