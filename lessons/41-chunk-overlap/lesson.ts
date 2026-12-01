// บทที่ 41: ชิ้นที่ซ้อนกัน
// ฝึกตั้ง chunkOverlap ให้ชิ้นที่ติดกันมีข้อความทับกันตอนท้ายและตอนต้น
//
// บทที่แล้วตัดเอกสารโดยไม่มีข้อความทับกันเลย ประโยคที่คาบอยู่ตรงรอยตัดจึงถูกแบ่งครึ่ง
// chunkOverlap คือจำนวนตัวอักษรท้ายชิ้นที่ยกไปไว้ต้นชิ้นถัดไป
// ชิ้นที่ติดกันจึงมีข้อความซ้ำกันสั้นๆ และประโยคตรงรอยต่อยังอยู่ครบในชิ้นใดชิ้นหนึ่ง
// overlap ต้องน้อยกว่า size เสมอ ถ้าไม่ใช่ ตัวตัดจะไม่ยอมสร้างให้
//
// วิธีรัน: pnpm lesson 41

import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";

// ให้มาแล้ว: ข้อความยาวจากคู่มือพนักงาน บทเดียวกับบทที่ 40
export const LONG_TEXT = [
  "บริษัทเปิดทำการวันจันทร์ถึงวันศุกร์ เวลาเก้าโมงเช้าถึงหกโมงเย็น พนักงานต้องลงเวลาทำงานก่อนเริ่มงานทุกวัน",
  "พนักงานมีสิทธิ์ลาพักร้อนปีละสิบสองวัน โดยต้องยื่นคำขอล่วงหน้า อย่างน้อยสามวันทำการ และให้หัวหน้างานอนุมัติก่อน",
  "การเบิกค่าเดินทางให้แนบใบเสร็จทุกครั้ง ระบบจะจ่ายเงินคืนภายในสิบห้าวันทำการ หลังได้รับเอกสารครบถ้วน",
  "หากพบปัญหาการใช้งานคอมพิวเตอร์ ให้แจ้งฝ่ายไอทีผ่านช่องทางที่กำหนด ห้ามซ่อมเครื่องด้วยตัวเอง",
  "พนักงานใหม่ต้องผ่านการอบรมความปลอดภัย ภายในเดือนแรก และอ่านคู่มือนี้ให้ครบ ก่อนเริ่มทำงานกับลูกค้า",
  "บริษัทให้ความสำคัญกับข้อมูลลูกค้า ห้ามนำข้อมูลออกนอกระบบ โดยไม่ได้รับอนุญาต หากสงสัยให้ถามหัวหน้างานก่อนทุกครั้ง",
].join(" ");

// ให้มาแล้ว: คำตอบของบทที่ 40 — ตัดข้อความตามขนาด โดยไม่มีข้อความทับกัน
export async function chunkText(text: string, size: number): Promise<string[]> {
  const splitter = new RecursiveCharacterTextSplitter({ chunkSize: size, chunkOverlap: 0 });
  return splitter.splitText(text);
}

export async function example() {
  const noOverlap = await chunkText(LONG_TEXT, 200);
  const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 200, chunkOverlap: 40 });
  const withOverlap = await splitter.splitText(LONG_TEXT);

  console.log(`overlap 0 → ${noOverlap.length} ชิ้น`);
  console.log("  ท้ายชิ้นที่ 1:", noOverlap[0].slice(-40));
  console.log("  ต้นชิ้นที่ 2:", noOverlap[1].slice(0, 40));

  console.log(`\noverlap 40 → ${withOverlap.length} ชิ้น`);
  console.log("  ท้ายชิ้นที่ 1:", withOverlap[0].slice(-40));
  console.log("  ต้นชิ้นที่ 2:", withOverlap[1].slice(0, 40));
  console.log("  ↑ ข้อความท้ายชิ้นที่ 1 ถูกยกมาซ้ำที่ต้นชิ้นที่ 2 ประโยคตรงรอยตัดจึงยังครบ");
}

// ข้อ 1: เขียน chunkWithOverlap(text, size, overlap) ให้ตัดข้อความ text เป็นชิ้นยาวไม่เกิน size โดยให้ท้ายชิ้นกับต้นชิ้นถัดไปซ้อนกัน overlap ตัวอักษร แล้วคืน array ของข้อความ ถ้า overlap ไม่น้อยกว่า size ให้โยน Error("overlap ต้องน้อยกว่า size") ออกมาก่อน โดยยังไม่ต้องสร้างตัวตัด
// แนวทาง: ตรวจเงื่อนไขของ overlap ตั้งแต่ต้นฟังก์ชันก่อน จากนั้นทำแบบตัวอย่าง แต่รับทั้งขนาดและจำนวนตัวอักษรที่ซ้อนจากพารามิเตอร์ และคืนผลของตัวตัดออกไปทั้งชุด
export async function chunkWithOverlap(text: string, size: number, overlap: number): Promise<string[]> {
  if (overlap >= size) {
    throw new Error("overlap ต้องน้อยกว่า size");
  }
  const splitter = new RecursiveCharacterTextSplitter({ chunkSize: size, chunkOverlap: overlap });
  return splitter.splitText(text);
}
