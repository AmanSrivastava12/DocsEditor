import { beforeAll, describe, expect, it } from "vitest";
import { connectEmbedded, type Database } from "@/lib/db";
import {
  createDocument, deleteDocument, getDocument, listDocuments, listShares,
  removeShare, renameDocument, saveContent, shareDocument,
} from "@/lib/documents";

// Runs the real SQL against an in-memory Postgres. Each test makes its own document.
let db: Database;
beforeAll(async () => {
  db = await connectEmbedded();
});

const status = (code: number) => expect.objectContaining({ status: code });

describe("access control", () => {
  it("hides a private document from everyone but its owner", async () => {
    const id = await createDocument(db, "alice", { title: "Private" });
    expect((await getDocument(db, "alice", id)).role).toBe("owner");
    await expect(getDocument(db, "bob", id)).rejects.toEqual(status(404));
    await expect(saveContent(db, "bob", id, "<p>x</p>", 1)).rejects.toEqual(status(404));
    await expect(deleteDocument(db, "bob", id)).rejects.toEqual(status(404));
    expect((await listDocuments(db, "bob")).some((d) => d.id === id)).toBe(false);
  });

  it("lets a viewer read but change nothing", async () => {
    const id = await createDocument(db, "alice", { content: "<p>original</p>" });
    await shareDocument(db, "alice", id, "carol@example.com", "viewer");
    expect((await getDocument(db, "carol", id)).content).toBe("<p>original</p>");
    await expect(saveContent(db, "carol", id, "<p>x</p>", 1)).rejects.toEqual(status(403));
    await expect(renameDocument(db, "carol", id, "x")).rejects.toEqual(status(403));
    expect((await getDocument(db, "alice", id)).content).toBe("<p>original</p>");
  });

  it("lets an editor edit and rename, but not share, delete or see who has access", async () => {
    const id = await createDocument(db, "alice");
    await shareDocument(db, "alice", id, "bob@example.com", "editor");
    await saveContent(db, "bob", id, "<p>from bob</p>", 1);
    await renameDocument(db, "bob", id, "Renamed");
    expect(await getDocument(db, "alice", id)).toMatchObject({ title: "Renamed", content: "<p>from bob</p>" });
    await expect(shareDocument(db, "bob", id, "carol@example.com", "editor")).rejects.toEqual(status(403));
    await expect(listShares(db, "bob", id)).rejects.toEqual(status(403));
    await expect(removeShare(db, "bob", id, "bob")).rejects.toEqual(status(403));
    await expect(deleteDocument(db, "bob", id)).rejects.toEqual(status(403));
  });

  it("changes a role in place and revokes access immediately", async () => {
    const id = await createDocument(db, "alice");
    await shareDocument(db, "alice", id, " Bob@Example.com ", "viewer");
    await shareDocument(db, "alice", id, "bob@example.com", "editor");
    expect((await listShares(db, "alice", id)).map((s) => [s.user.id, s.role])).toEqual([["bob", "editor"]]);
    await removeShare(db, "alice", id, "bob");
    await expect(getDocument(db, "bob", id)).rejects.toEqual(status(404));
  });

  it("rejects sharing with yourself or an unknown email", async () => {
    const id = await createDocument(db, "alice");
    await expect(shareDocument(db, "alice", id, "alice@example.com", "editor")).rejects.toEqual(status(400));
    await expect(shareDocument(db, "alice", id, "nobody@example.com", "editor")).rejects.toEqual(status(404));
  });

  it("labels owned and shared documents in the list", async () => {
    const id = await createDocument(db, "alice", { title: "Listed" });
    await shareDocument(db, "alice", id, "bob@example.com", "viewer");
    const find = async (user: string) => (await listDocuments(db, user)).find((d) => d.id === id);
    expect(await find("alice")).toMatchObject({ role: "owner", shareCount: 1 });
    expect(await find("bob")).toMatchObject({ role: "viewer", ownerName: "Alice Chen" });
  });

  it("deletes a document along with its shares", async () => {
    const id = await createDocument(db, "alice");
    await shareDocument(db, "alice", id, "bob@example.com", "editor");
    await deleteDocument(db, "alice", id);
    await expect(getDocument(db, "bob", id)).rejects.toEqual(status(404));
  });
});

describe("saving", () => {
  it("refuses a save based on an outdated version", async () => {
    const id = await createDocument(db, "alice");
    expect(await saveContent(db, "alice", id, "<p>first</p>", 1)).toEqual({ version: 2 });
    await expect(saveContent(db, "alice", id, "<p>stale</p>", 1)).rejects.toMatchObject({
      status: 409,
      details: { currentVersion: 2 },
    });
    expect((await getDocument(db, "alice", id)).content).toBe("<p>first</p>");
  });

  it("accepts a repeat of a save that already succeeded", async () => {
    const id = await createDocument(db, "alice");
    await saveContent(db, "alice", id, "<p>same</p>", 1);
    expect(await saveContent(db, "alice", id, "<p>same</p>", 1)).toEqual({ version: 2 });
  });

  it("keeps formatting and strips scripts", async () => {
    const id = await createDocument(db, "alice");
    const formatted = "<h2>T</h2><p><strong>b</strong><em>i</em><u>u</u></p><ul><li><p>x</p></li></ul>";
    await saveContent(
      db, "alice", id,
      `${formatted}<script>alert(1)</script><p onclick="x()"><a href="javascript:alert(1)">l</a></p>`, 1,
    );
    const { content } = await getDocument(db, "alice", id);
    expect(content).toContain(formatted);
    expect(content).not.toMatch(/script|onclick|alert/);
  });
});
