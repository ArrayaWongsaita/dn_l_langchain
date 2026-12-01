// บทที่ 39: โหลดเอกสารจากไฟล์
// ฝึกอ่านไฟล์ข้อความให้เป็น Document ของ LangChain: pageContent กับ metadata
//
// เอกสารที่จะให้โมเดลค้นต้องอยู่ในรูปที่ LangChain ใช้ต่อได้
// หน่วยพื้นฐานคือ Document ซึ่งมีสองส่วน: pageContent คือข้อความ และ metadata คือข้อมูลเกี่ยวกับข้อความนั้น
// metadata.source บอกว่าเอกสารมาจากไฟล์ไหน เพื่ออ้างถึงที่มาได้ตอนตอบ
// ไฟล์ข้อความโหลดได้ด้วย TextLoader ส่วน PDF หรือหน้าเว็บก็มี loader ของมันเอง
//
// วิธีรัน: pnpm lesson 39

import { Document } from "@langchain/core/documents";
import { TextLoader } from "@langchain/classic/document_loaders/fs/text";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

// ให้มาแล้ว: โฟลเดอร์ docs/ ในบทนี้มีไฟล์นโยบายตัวอย่าง 3 ไฟล์
const DOCS_DIR = join(import.meta.dirname, "docs");

export async function example() {
  const file = join(DOCS_DIR, "leave-policy.txt");
  const [doc] = await new TextLoader(file).load();

  console.log("pageContent ยาว", doc.pageContent.length, "ตัวอักษร");
  console.log("metadata:", doc.metadata);
  console.log("บรรทัดแรก:", doc.pageContent.split("\n")[0]);
}

// ข้อ 1: เขียน loadFolder(dir) ให้อ่านไฟล์ .txt ทุกไฟล์ในโฟลเดอร์ dir แล้วคืน Document หนึ่งอันต่อไฟล์ เรียงตามชื่อไฟล์ โดย pageContent เป็นข้อความทั้งไฟล์ และ metadata.source เป็นชื่อไฟล์เท่านั้น (ไม่ใช่ path เต็ม)
// แนวทาง: อ่านรายชื่อไฟล์ในโฟลเดอร์ก่อน กรองเอาเฉพาะ .txt แล้วเรียงชื่อ จากนั้นอ่านเนื้อหาแต่ละไฟล์เป็นข้อความ แล้วสร้าง Document หนึ่งอันต่อไฟล์พร้อมใส่ชื่อไฟล์ใน metadata; ระวัง source ต้องเป็นชื่อไฟล์ ไม่ใช่ path ที่ต่อจาก dir
export async function loadFolder(dir: string): Promise<Document[]> {
  const names = (await readdir(dir)).filter((name) => name.endsWith(".txt")).sort();
  const docs: Document[] = [];
  for (const name of names) {
    const text = await readFile(join(dir, name), "utf8");
    docs.push(new Document({ pageContent: text, metadata: { source: name } }));
  }
  return docs;
}
