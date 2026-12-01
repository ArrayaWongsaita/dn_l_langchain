// บทที่ 12: token คือหน่วยที่ถูกนับ
// ฝึกอ่านจำนวน token ที่โมเดลใช้ จาก usage_metadata ของคำตอบ
//
// โมเดลไม่ได้อ่านข้อความเป็นตัวอักษร แต่แบ่งข้อความเป็นชิ้นเล็กๆ เรียกว่า token
// จำนวน token คือสิ่งที่ผู้ให้บริการนับ ทั้งขาเข้าตอนส่งคำขอ และขาออกตอนโมเดลตอบ
// ข้อความไทยที่ความหมายเดียวกันมักกิน token มากกว่าข้อความอังกฤษ
// คำตอบมักมี usage_metadata บอกจำนวน token ขาเข้า ขาออก และผลรวม
//
// วิธีรัน: pnpm lesson 12

import { AIMessage } from "@langchain/core/messages";
import { ChatGroq } from "@langchain/groq";

// ให้มาแล้ว: โมเดลหลักของคอร์ส — บทนี้ใช้ถามสองประโยคในตัวอย่าง
export const model = new ChatGroq({ model: "qwen/qwen3.8-27b", maxTokens: 50 });

export async function example() {
  const english = await model.invoke("Hello, how are you today?");
  const thai = await model.invoke("สวัสดี วันนี้คุณเป็นอย่างไรบ้าง");

  console.log("อังกฤษ →", english.content);
  console.log("input_tokens (อังกฤษ) →", english.usage_metadata?.input_tokens);
  console.log("ไทย →", thai.content);
  console.log("input_tokens (ไทย) →", thai.usage_metadata?.input_tokens);
}

// ข้อ 1: เขียน costRatio(thai, english) ให้คืนจำนวน token ขาเข้าของประโยคไทยเป็นกี่เท่าของประโยคอังกฤษ (ปัดทศนิยม 1 ตำแหน่ง; ถ้าอังกฤษเป็น 0 หรือข้อความไหนไม่มี usage_metadata ให้คืน 0)
// แนวทาง: อ่านจำนวน token ขาเข้าของทั้งสองข้อความจาก usage_metadata แล้วหารกัน จากนั้นปัดให้เหลือทศนิยม 1 ตำแหน่ง
export function costRatio(thai: AIMessage, english: AIMessage): number {
  const thaiTokens = thai.usage_metadata?.input_tokens ?? 0;
  const englishTokens = english.usage_metadata?.input_tokens ?? 0;
  if (englishTokens === 0) return 0;
  return Math.round((thaiTokens / englishTokens) * 10) / 10;
}
