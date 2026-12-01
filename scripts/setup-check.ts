// pnpm setup-check — ตรวจว่าเครื่องพร้อมเรียนจริง: Node, key ทั้ง 3, และ Postgres ที่มี pgvector
import pg from "pg";

let bad = 0;
const ok = (msg: string) => console.log(`✅ ${msg}`);
const warn = (msg: string) => console.log(`⚠️ ${msg}`);
const no = (msg: string, hint: string) => {
  bad++;
  console.log(`❌ ${msg}\n   ↳ ${hint}`);
};

const major = Number(process.versions.node.split(".")[0]);
major >= 22 ? ok(`Node ${process.versions.node}`) : no(`Node ${process.versions.node}`, "ต้องใช้ Node 22 ขึ้นไป");

async function post(url: string, key: string | undefined, body: unknown, header = "authorization") {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (header === "authorization") headers.authorization = `Bearer ${key}`;
  else headers[header] = key ?? "";
  const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
  return res.status;
}

async function api(name: string, envName: string, call: () => Promise<number>) {
  if (!process.env[envName]) return no(`${name}: ไม่พบ ${envName}`, "คัดลอก .env.example เป็น .env แล้วใส่ key");
  try {
    const status = await call();
    if (status === 200) ok(`${name}: เรียกได้`);
    else if (status === 429) warn(`${name}: ติด limit ชั่วคราว (key ใช้ได้ รอแล้วลองใหม่)`);
    else if (status === 401 || status === 403) no(`${name}: key ไม่ถูกต้อง (HTTP ${status})`, `ตรวจ ${envName} ใน .env`);
    else no(`${name}: HTTP ${status}`, "ลองใหม่ หรือตรวจชื่อโมเดล/URL");
  } catch (error) {
    no(`${name}: เรียกไม่ถึง`, String((error as Error).message));
  }
}

const chat = { messages: [{ role: "user", content: "hi" }], max_tokens: 8 };
await api("Groq", "GROQ_API_KEY", () =>
  post("https://api.groq.com/openai/v1/chat/completions", process.env.GROQ_API_KEY, { model: "qwen/qwen3.8-27b", ...chat }));
await api("TokenMe", "TOKENME_API_KEY", () =>
  post("https://api.tokenme.limited/api/v1/chat/completions", process.env.TOKENME_API_KEY, { model: "deepseek-ai/deepseek-v4.1-flash-1017", ...chat }));
await api("Google embedding", "GOOGLE_API_KEY", () =>
  post("https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent", process.env.GOOGLE_API_KEY,
    { content: { parts: [{ text: "hello" }] }, outputDimensionality: 768 }, "x-goog-api-key"));

const databaseUrl = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5439/langchain";
const client = new pg.Client({ connectionString: databaseUrl, connectionTimeoutMillis: 5000 });
try {
  await client.connect();
  const ext = await client.query("select 1 from pg_extension where extname = 'vector'");
  ext.rowCount ? ok("Postgres: เชื่อมได้ และมี pgvector") : no("Postgres: เชื่อมได้ แต่ไม่มี extension vector", "ใช้ docker compose ของโปรเจกต์นี้ (image pgvector)");
} catch (error) {
  no("Postgres: เชื่อมไม่ได้", `รัน \`docker compose up -d\` ก่อน (${(error as Error).message})`);
} finally {
  await client.end().catch(() => {});
}

console.log(bad === 0 ? "\nพร้อมเรียนแล้ว" : `\nยังไม่พร้อม ${bad} เรื่อง แก้ตามบรรทัด ↳ แล้วรันใหม่`);
process.exit(bad === 0 ? 0 : 1);
