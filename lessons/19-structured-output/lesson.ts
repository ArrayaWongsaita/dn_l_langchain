// บทที่ 19: คำตอบเป็น object
// ฝึกให้โมเดลตอบกลับมาเป็น object ตาม schema ที่เรากำหนด แทนข้อความที่ต้องแกะเอง
//
// ปกติโมเดลตอบเป็นข้อความ เราต้องเดารูปแบบแล้วแกะเอง ซึ่งพังง่ายเมื่อคำตอบเปลี่ยน
// ถ้าบอก schema ตั้งแต่ตอนเรียก ผลที่ได้จะเป็น object ที่มี field ครบตาม schema ทันที
// อ่านค่าได้ตรงๆ เช่น result.score โดยไม่ต้อง JSON.parse หรือตัดข้อความ
// ใช้กับงานดึงข้อมูล เช่น อ่านอีเมลสั่งของหรือรีวิว แล้วเก็บลงฐานข้อมูล
//
// วิธีรัน: pnpm lesson 19

import { ChatGroq } from "@langchain/groq";
import { z } from "zod";

// ให้มาแล้ว: schema ของผลวิเคราะห์รีวิว (บทที่ 18)
export const ReviewSchema = z.object({
  sentiment: z.enum(["positive", "negative", "neutral"]).describe("ความรู้สึกของรีวิว: positive (ชอบ), negative (ไม่ชอบ) หรือ neutral (เฉยๆ)"),
  score: z.number().int().min(1).max(5).describe("คะแนนความพอใจ เป็นจำนวนเต็มตั้งแต่ 1 ถึง 5"),
  summary: z.string().describe("สรุปเนื้อหารีวิวสั้นๆ เป็นข้อความ"),
});

// ให้มาแล้ว: โมเดลหลักของคอร์ส (บทที่ 07) — สร้างครั้งเดียวแล้วใช้ได้ทุกที่
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 200 });

// ให้มาแล้ว: ชนิดของผลลัพธ์ที่ตรงกับ ReviewSchema
export type Review = {
  sentiment: "positive" | "negative" | "neutral";
  score: number;
  summary: string;
};

export async function example() {
  const structured = model.withStructuredOutput(ReviewSchema);
  const result = await structured.invoke(
    "วิเคราะห์รีวิว: ส่งของไวมาก แพ็กดี ของตรงปก แต่ราคาแรงไปนิด",
  );

  console.log("ผลที่ได้ →", result);
  console.log("typeof result.score →", typeof result.score);
}

// ข้อ 1: เขียน analyzeReview(text) ให้คืนผลวิเคราะห์รีวิว text เป็น object ตาม ReviewSchema (sentiment, score, summary)
// แนวทาง: สร้างโมเดลที่ผูก ReviewSchema ไว้ แล้วเรียกด้วยคำสั่งที่ต่อข้อความรีวิวเข้าไป; คืนค่าที่ await แล้ว
export async function analyzeReview(text: string): Promise<Review> {
  const structured = model.withStructuredOutput(ReviewSchema);
  const result = await structured.invoke(`วิเคราะห์รีวิว: ${text}`);
  return result;
}
