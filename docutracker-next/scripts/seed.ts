import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { eq, sql } from "drizzle-orm";
import { auth } from "../src/lib/auth";
import { db, pool } from "../src/db";
import {
  documentStatusHistory,
  documentTypes,
  documents,
  people,
  user,
} from "../src/db/schema";

const load = <T>(f: string): T[] =>
  JSON.parse(readFileSync(join(__dirname, "data", f), "utf8"))[0].json_agg;

const d = (v: string | null) => (v ? new Date(v) : undefined);

function chunks<T>(arr: T[], n = 100): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

async function main() {
  const oldUser = load<any>("users.json")[0];
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 8)
    throw new Error("ADMIN_PASSWORD kosong atau < 8 karakter");

  // 1. Admin user (Better Auth) — idempotent
  let [admin] = await db.select().from(user).where(eq(user.email, oldUser.email));
  if (!admin) {
    const res = await auth.api.createUser({
      body: {
        email: oldUser.email,
        password,
        name: oldUser.full_name,
        role: "admin",
      },
    });
    [admin] = await db.select().from(user).where(eq(user.id, res.user.id));
    console.log("✓ admin dibuat:", admin.email, "role =", admin.role);
  } else {
    console.log("• admin sudah ada, dilewati");
  }
  const mapUser = (id: string | null) => (id === oldUser.id ? admin.id : null);

  // 2. document_types
  const types = load<any>("doc-types.json");
  for (const c of chunks(types))
    await db
      .insert(documentTypes)
      .values(
        c.map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description,
          createdBy: mapUser(t.created_by),
          createdAt: d(t.created_at),
        })),
      )
      .onConflictDoNothing();

  // 3. people
  const ppl = load<any>("people.json");
  for (const c of chunks(ppl))
    await db
      .insert(people)
      .values(
        c.map((p) => ({
          id: p.id,
          name: p.name,
          position: p.position,
          division: p.division,
          phone: p.phone,
          notes: p.notes,
          createdBy: mapUser(p.created_by),
          createdAt: d(p.created_at),
          updatedAt: d(p.updated_at),
        })),
      )
      .onConflictDoNothing();

  // 4. documents
  const docs = load<any>("documents.json");
  for (const c of chunks(docs))
    await db
      .insert(documents)
      .values(
        c.map((x) => ({
          id: x.id,
          documentTypeId: x.document_type_id,
          title: x.title,
          docNumber: x.doc_number,
          area: x.area,
          currentStatus: x.current_status,
          currentHolderId: x.current_holder_id,
          submitDate: x.submit_date,
          submittedBy: x.submitted_by,
          createdBy: mapUser(x.created_by),
          createdAt: d(x.created_at),
          updatedAt: d(x.updated_at),
        })),
      )
      .onConflictDoNothing();

  // 5. history
  const hist = load<any>("history.json");
  for (const c of chunks(hist))
    await db
      .insert(documentStatusHistory)
      .values(
        c.map((h) => ({
          id: h.id,
          documentId: h.document_id,
          status: h.status,
          holderId: h.holder_id,
          notes: h.notes,
          changedBy: mapUser(h.changed_by),
          changedAt: d(h.changed_at),
        })),
      )
      .onConflictDoNothing();

  // 6. verifikasi
  const count = async (t: string) =>
    Number((await db.execute(sql.raw(`select count(*)::int c from ${t}`))).rows[0].c);
  const got = {
    user: await count('"user"'),
    document_types: await count("document_types"),
    people: await count("people"),
    documents: await count("documents"),
    document_status_history: await count("document_status_history"),
  };
  const want = {
    user: 1,
    document_types: types.length,
    people: ppl.length,
    documents: docs.length,
    document_status_history: hist.length,
  };
  console.table({ want, got });
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    throw new Error("Jumlah baris tidak cocok!");
  }
  console.log("✓ semua data cocok dengan export Supabase");
  await pool.end();
}

main().catch(async (e) => {
  console.error("✗", e);
  await pool.end().catch(() => {});
  process.exit(1);
});
