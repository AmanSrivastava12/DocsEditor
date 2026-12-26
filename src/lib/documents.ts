import { randomUUID } from "node:crypto";
import { cleanContent, cleanTitle } from "./content";
import type { Database } from "./db";
import { AppError } from "./errors";
import type { DocumentDetail, DocumentSummary, Role, Share, ShareRole, User } from "./types";

// Every function takes the acting user's id and checks access itself, so no route
// or page can reach a document without going through these rules.

const RANK: Record<Role, number> = { viewer: 0, editor: 1, owner: 2 };

/** Someone with no access gets 404, so they cannot learn that the document exists. */
async function requireRole(db: Database, userId: string, documentId: string, needed: Role) {
  const [row] = await db.query<{ role: Role }>(
    `SELECT CASE WHEN d.owner_id = $2 THEN 'owner' ELSE s.role END AS role
     FROM documents d
     LEFT JOIN document_shares s ON s.document_id = d.id AND s.user_id = $2
     WHERE d.id = $1 AND (d.owner_id = $2 OR s.user_id IS NOT NULL)`,
    [documentId, userId],
  );
  if (!row) throw new AppError(404, "Document not found.");
  if (RANK[row.role] < RANK[needed]) {
    throw new AppError(
      403,
      needed === "owner" ? "Only the owner can do that." : "You have view-only access to this document.",
    );
  }
  return row.role;
}

export async function listUsers(db: Database): Promise<User[]> {
  return db.query<User>("SELECT id, name, email FROM users ORDER BY name");
}

export async function findUser(db: Database, id: string): Promise<User | null> {
  const [user] = await db.query<User>("SELECT id, name, email FROM users WHERE id = $1", [id]);
  return user ?? null;
}

export async function listDocuments(db: Database, userId: string): Promise<DocumentSummary[]> {
  const rows = await db.query<Omit<DocumentSummary, "updatedAt"> & { updatedAt: Date }>(
    `SELECT d.id, d.title, d.updated_at AS "updatedAt", o.name AS "ownerName",
            CASE WHEN d.owner_id = $1 THEN 'owner' ELSE s.role END AS role,
            (SELECT count(*)::int FROM document_shares c WHERE c.document_id = d.id) AS "shareCount"
     FROM documents d
     JOIN users o ON o.id = d.owner_id
     LEFT JOIN document_shares s ON s.document_id = d.id AND s.user_id = $1
     WHERE d.owner_id = $1 OR s.user_id IS NOT NULL
     ORDER BY d.updated_at DESC`,
    [userId],
  );
  return rows.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() }));
}

export async function createDocument(
  db: Database,
  userId: string,
  input: { title?: string; content?: string } = {},
): Promise<string> {
  const id = randomUUID();
  await db.query("INSERT INTO documents (id, owner_id, title, content) VALUES ($1, $2, $3, $4)", [
    id,
    userId,
    cleanTitle(input.title ?? ""),
    cleanContent(input.content ?? ""),
  ]);
  return id;
}

export async function getDocument(db: Database, userId: string, id: string): Promise<DocumentDetail> {
  const role = await requireRole(db, userId, id, "viewer");
  const [row] = await db.query<{
    id: string; title: string; content: string; version: number; updatedAt: Date;
    ownerId: string; ownerName: string; ownerEmail: string;
  }>(
    `SELECT d.id, d.title, d.content, d.version, d.updated_at AS "updatedAt",
            o.id AS "ownerId", o.name AS "ownerName", o.email AS "ownerEmail"
     FROM documents d JOIN users o ON o.id = d.owner_id
     WHERE d.id = $1`,
    [id],
  );
  if (!row) throw new AppError(404, "Document not found.");
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
    role,
    owner: { id: row.ownerId, name: row.ownerName, email: row.ownerEmail },
  };
}

export async function renameDocument(db: Database, userId: string, id: string, title: string) {
  await requireRole(db, userId, id, "editor");
  const cleaned = cleanTitle(title);
  await db.query("UPDATE documents SET title = $2, updated_at = now() WHERE id = $1", [id, cleaned]);
  return { title: cleaned };
}

/**
 * Saves only if nobody else has saved since `baseVersion`. Without live
 * collaboration this is what prevents two editors silently overwriting each other.
 */
export async function saveContent(
  db: Database,
  userId: string,
  id: string,
  content: string,
  baseVersion: number,
): Promise<{ version: number }> {
  await requireRole(db, userId, id, "editor");
  const cleaned = cleanContent(content);
  const [saved] = await db.query<{ version: number }>(
    `UPDATE documents SET content = $2, version = version + 1, updated_at = now()
     WHERE id = $1 AND version = $3 RETURNING version`,
    [id, cleaned, baseVersion],
  );
  if (saved) return saved;

  const [current] = await db.query<{ version: number; content: string }>(
    "SELECT version, content FROM documents WHERE id = $1",
    [id],
  );
  if (!current) throw new AppError(404, "Document not found.");
  // A retry after a lost response: the earlier attempt did save this exact content.
  if (current.content === cleaned) return { version: current.version };
  throw new AppError(409, "Someone else changed this document since you opened it.", {
    currentVersion: current.version,
  });
}

export async function deleteDocument(db: Database, userId: string, id: string) {
  await requireRole(db, userId, id, "owner");
  await db.query("DELETE FROM documents WHERE id = $1", [id]);
}

export async function listShares(db: Database, userId: string, id: string): Promise<Share[]> {
  await requireRole(db, userId, id, "owner");
  const rows = await db.query<User & { role: ShareRole }>(
    `SELECT u.id, u.name, u.email, s.role
     FROM document_shares s JOIN users u ON u.id = s.user_id
     WHERE s.document_id = $1 ORDER BY u.name`,
    [id],
  );
  return rows.map(({ role, ...user }) => ({ user, role }));
}

/** Grants access, or changes the role of someone who already has it. */
export async function shareDocument(
  db: Database,
  userId: string,
  id: string,
  email: string,
  role: ShareRole,
) {
  await requireRole(db, userId, id, "owner");
  const [target] = await db.query<{ id: string }>("SELECT id FROM users WHERE email = $1", [
    email.trim().toLowerCase(),
  ]);
  if (!target) throw new AppError(404, "No account uses that email address.");
  if (target.id === userId) throw new AppError(400, "You already own this document.");
  await db.query(
    `INSERT INTO document_shares (document_id, user_id, role) VALUES ($1, $2, $3)
     ON CONFLICT (document_id, user_id) DO UPDATE SET role = excluded.role`,
    [id, target.id, role],
  );
}

export async function removeShare(db: Database, userId: string, id: string, targetId: string) {
  await requireRole(db, userId, id, "owner");
  await db.query("DELETE FROM document_shares WHERE document_id = $1 AND user_id = $2", [id, targetId]);
}
