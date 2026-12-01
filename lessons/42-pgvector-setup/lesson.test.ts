// ตัวตรวจของบท 42: ผู้เรียนไม่ต้องแก้ไฟล์นี้
import { fileURLToPath } from "node:url";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { PGVectorStore } from "@langchain/pgvector";
import { Client } from "pg";
import {
  exercise,
  fail,
  readSource,
  exerciseSource,
  stripComments,
  TodoError,
} from "../../src/lib/lesson.ts";
import * as lesson from "./lesson.ts";

const LESSON_FILE = fileURLToPath(new URL("./lesson.ts", import.meta.url));
const TABLE = "ch42_check";
const DROP_TABLE = `DROP TABLE IF EXISTS public.${TABLE}`;
const DIMENSIONS = 768;

type Column = { name: string; type: string; fullType: string; typmod: number };

function shortError(error: unknown): string {
  return String((error as Error)?.message ?? error).split("\n")[0];
}

/** แปลง error ตอนสร้าง vector store ให้เป็นข้อความที่บอกว่าต้องแก้อะไร */
function explainCreateError(error: unknown): string {
  const reason = shortError(error);
  if (/postgresConnectionOptions/i.test(reason)) {
    return "ส่งที่อยู่ฐานข้อมูลผ่าน postgresConnectionOptions ใน config ไม่ใช่ใส่ connectionString ไว้ตรงๆ";
  }
  if (/API key for Google/i.test(reason)) {
    return "ยังไม่ได้ตั้ง GOOGLE_API_KEY ให้ makeEmbeddings(): ตรวจไฟล์ .env ของ playground";
  }
  if (/ECONNREFUSED|ENOTFOUND|password authentication|does not exist|timeout/i.test(reason)) {
    return `ต่อฐานข้อมูล Postgres ไม่ได้: ${reason} — ตรวจว่า container ของคอร์สรันอยู่`;
  }
  return `createStore ทำงานผิดพลาด: ${reason}`;
}

/** อ่านคอลัมน์ของตารางจาก pg_attribute พร้อมชนิดและขนาดที่เก็บใน typmod */
async function columnsOf(client: Client, table: string): Promise<Column[]> {
  const { rows } = await client.query(
    `SELECT a.attname AS "name", t.typname AS "type",
            format_type(a.atttypid, a.atttypmod) AS "full_type", a.atttypmod AS "typmod"
       FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       JOIN pg_type t ON t.oid = a.atttypid
      WHERE c.oid = to_regclass($1) AND a.attnum > 0 AND NOT a.attisdropped
      ORDER BY a.attnum`,
    [`public.${table}`],
  );
  return rows.map((row: Record<string, unknown>) => ({
    name: String(row.name),
    type: String(row.type),
    fullType: String(row.full_type),
    typmod: Number(row.typmod),
  }));
}

function nameList(columns: Column[]): string {
  return columns.map((column) => column.name).join(", ");
}

/** จำนวนมิติของคอลัมน์เวกเตอร์: อ่านจากชนิดที่ format_type พิมพ์ออกมา หรือจาก typmod */
function vectorDimension(column: Column): number {
  const fromType = column.fullType.match(/\((\d+)\)/);
  if (fromType) return Number(fromType[1]);
  return column.typmod > 0 ? column.typmod : 0;
}

/** หาคอลัมน์ตามชื่อ แล้วบอกว่าต้องแก้อะไรถ้าไม่มี */
function requireColumn(columns: Column[], name: string, hint: string): Column {
  const hit = columns.find((column) => column.name === name);
  if (!hit) fail(`ตารางไม่มีคอลัมน์ ${name}: ${hint} — ตอนนี้มีคอลัมน์ ${nameList(columns)}`);
  return hit;
}

exercise(1, "สร้างตารางเก็บเวกเตอร์ใน Postgres", async () => {
  const client = new Client({
    connectionString: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5439/langchain",
  });
  let store: unknown;

  try {
    try {
      await client.connect();
    } catch (error) {
      fail(`ต่อฐานข้อมูล Postgres ไม่ได้: ${shortError(error)} — ตรวจว่า container ของคอร์สรันอยู่`);
    }

    // เริ่มจากไม่มีตารางนี้: initialize ที่ถูกต้องต้องสร้างตารางให้เอง
    await client.query(DROP_TABLE);

    // เรียกฟังก์ชันของผู้เรียนก่อน: ถ้ายังเป็น stub (todo) จะได้ 📝 โดยไม่ตรวจอะไรต่อ
    try {
      store = await lesson.createStore(TABLE);
    } catch (error) {
      if (error instanceof TodoError) throw error;
      fail(explainCreateError(error));
    }
    if (!(store instanceof PGVectorStore)) {
      const kind = store === null ? "null" : Array.isArray(store) ? "array" : typeof store;
      fail(`createStore ต้องคืน PGVectorStore แต่ได้ ${kind}: คืนผลของ PGVectorStore.initialize(...) ตรงๆ`);
    }

    // ---------- ตรวจตารางจริงในฐานข้อมูล ไม่เรียก API ----------
    const columns = await columnsOf(client, TABLE);
    if (columns.length === 0) {
      fail(
        `ยังไม่มีตาราง ${TABLE} ในฐานข้อมูล: ตารางถูกสร้างโดย PGVectorStore.initialize(...) ส่วน new PGVectorStore ได้ vector store เปล่าๆ ที่ไม่มีตาราง`,
      );
    }

    const vector = columns.find((column) => column.type === "vector");
    if (!vector) {
      fail(`ตาราง ${TABLE} ไม่มีคอลัมน์ชนิด vector: ให้ columns.vectorColumnName เป็นชื่อคอลัมน์เวกเตอร์ — ตอนนี้มี ${nameList(columns)}`);
    }
    if (vector.name !== "embedding") {
      fail(`คอลัมน์เวกเตอร์ชื่อ "${vector.name}": ตั้ง columns.vectorColumnName เป็น "embedding"`);
    }
    const dimension = vectorDimension(vector);
    if (dimension !== DIMENSIONS) {
      if (dimension === 0) {
        fail(`คอลัมน์ embedding ยังไม่กำหนดขนาด (ชนิดตอนนี้คือ ${vector.fullType}): บอกขนาด ${DIMENSIONS} ให้ config ด้วยคีย์ dimensions ตอนเรียก initialize`);
      }
      fail(`คอลัมน์ embedding เก็บเวกเตอร์ ${dimension} มิติ: ต้องเป็น ${DIMENSIONS} ให้ตรงกับ makeEmbeddings()`);
    }

    const id = requireColumn(columns, "id", 'ตั้ง columns.idColumnName เป็น "id"');
    if (id.type !== "uuid") fail(`คอลัมน์ id เป็นชนิด ${id.type}: PGVectorStore สร้าง id เป็น uuid`);

    const content = requireColumn(columns, "content", 'ตั้ง columns.contentColumnName เป็น "content" (ค่าปริยายของ vector store คือ "text")');
    if (content.type !== "text") fail(`คอลัมน์ content เป็นชนิด ${content.type}: ข้อความเก็บเป็น text`);

    const metadata = requireColumn(columns, "metadata", 'ตั้ง columns.metadataColumnName เป็น "metadata"');
    if (metadata.type !== "jsonb") fail(`คอลัมน์ metadata เป็นชนิด ${metadata.type}: metadata เก็บเป็น jsonb`);

    // ---------- ตรวจว่าใช้ embeddings ที่ให้มา ไม่ได้สร้างตัวใหม่ ----------
    const embeddings = store.embeddings;
    if (!(embeddings instanceof GoogleGenerativeAIEmbeddings)) {
      fail("vector store ต้องสร้างด้วย embeddings จาก makeEmbeddings(): เรียกให้ได้ object มาแล้วส่งเข้า initialize");
    }
    if (embeddings.outputDimensionality !== DIMENSIONS) {
      fail(`embeddings ของ vector store ต้องขอเวกเตอร์ ${DIMENSIONS} มิติ: ใช้ makeEmbeddings() ที่ตั้งไว้ ไม่ใช่สร้าง embeddings ตัวใหม่`);
    }

    // ---------- ตรวจรูปแบบของโค้ดในข้อ ไม่เรียก API ----------
    const source = stripComments(exerciseSource(readSource(LESSON_FILE), 1)).replace(/\s+/g, " ");
    if (!/PGVectorStore\s*\.\s*initialize\s*\(/.test(source)) {
      fail("ต้องสร้าง vector store ด้วย PGVectorStore.initialize(embeddings, config) ไม่ใช่ new PGVectorStore(...)");
    }
    if (!/\bawait\s+[^;]*PGVectorStore\s*\.\s*initialize\s*\(/.test(source)) {
      fail("ต้อง await ตอนสร้าง vector store: initialize คืน Promise ที่สร้างตารางให้เสร็จก่อน แล้วค่อยคืน");
    }
    if (source.includes(`"${TABLE}"`) || source.includes(`'${TABLE}'`)) {
      fail(`ห้ามเขียนชื่อตาราง "${TABLE}" ตายตัวในโค้ด: ต้องใช้ tableName ที่รับเข้ามา`);
    }
    if (!/\btableName\b/.test(source)) {
      fail("ต้องส่ง tableName ที่รับเข้ามาไปเป็นชื่อตารางใน config");
    }
  } finally {
    if (store instanceof PGVectorStore) await store.end().catch(() => {});
    await client.query(DROP_TABLE).catch(() => {});
    await client.end().catch(() => {});
  }
});
