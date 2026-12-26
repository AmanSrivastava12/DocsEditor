"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { IMPORT_EXTENSIONS, IMPORT_HINT, MAX_IMPORT_BYTES } from "@/lib/import-config";
import type { DocumentSummary, User } from "@/lib/types";
import { LocalTime } from "./LocalTime";
import { UserMenu } from "./UserMenu";

export function Dashboard({ user, documents }: { user: User; documents: DocumentSummary[] }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"" | "create" | "import" | "delete">("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  const owned = documents.filter((document) => document.role === "owner");
  const shared = documents.filter((document) => document.role !== "owner");

  async function run(kind: "create" | "import" | "delete", action: () => Promise<void>) {
    setBusy(kind);
    setError("");
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught));
    }
    setBusy("");
  }

  const create = () =>
    run("create", async () => {
      const { id } = await api<{ id: string }>("POST", "/api/documents");
      router.push(`/documents/${id}`);
    });

  function importFile(file: File | undefined) {
    if (!file || busy) return;
    // Quick feedback only; the server repeats both checks.
    if (!IMPORT_EXTENSIONS.some((extension) => file.name.toLowerCase().endsWith(extension))) {
      setError(`Can't import "${file.name}". Use ${IMPORT_EXTENSIONS.join(", ")}.`);
      return;
    }
    if (file.size > MAX_IMPORT_BYTES) {
      setError(`"${file.name}" is larger than 2 MB.`);
      return;
    }
    void run("import", async () => {
      const form = new FormData();
      form.set("file", file);
      const { id } = await api<{ id: string }>("POST", "/api/documents/import", form);
      router.push(`/documents/${id}`);
    });
  }

  function remove(document: DocumentSummary) {
    const others = document.shareCount > 0 ? " Everyone it is shared with will lose access." : "";
    if (!window.confirm(`Delete "${document.title}"?${others} This can't be undone.`)) return;
    void run("delete", async () => {
      await api("DELETE", `/api/documents/${document.id}`);
      router.refresh();
    });
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    importFile(event.dataTransfer.files[0]);
  }

  return (
    <div
      className={dragging ? "page dragging" : "page"}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      <header className="topbar">
        <span className="brand">Ajaia Docs</span>
        <UserMenu user={user} />
      </header>

      <main className="dashboard">
        <div className="dashboard-head">
          <h1>Documents</h1>
          <div className="actions">
            <button className="button" disabled={!!busy} onClick={() => fileInput.current?.click()}>
              {busy === "import" ? "Importing…" : "Import file"}
            </button>
            <button className="button primary" disabled={!!busy} onClick={create}>
              New document
            </button>
          </div>
          <input
            ref={fileInput}
            type="file"
            hidden
            aria-label="File to import"
            accept={IMPORT_EXTENSIONS.join(",")}
            onChange={(event) => {
              importFile(event.target.files?.[0]);
              event.target.value = ""; // allow choosing the same file again
            }}
          />
        </div>
        <p className="muted hint">Import a file, or drop one anywhere here, to start a new document. {IMPORT_HINT}</p>
        {error && <p className="error" role="alert">{error}</p>}

        <section aria-labelledby="owned-heading">
          <h2 id="owned-heading">Owned by you</h2>
          {owned.length === 0 ? (
            <p className="empty">Nothing here yet. Create a document or import a file to get started.</p>
          ) : (
            <ul className="doc-list">
              {owned.map((document) => (
                <li key={document.id}>
                  <Link href={`/documents/${document.id}`} prefetch={false}>
                    <span className="doc-title">{document.title}</span>
                    <span className="muted">
                      {document.shareCount === 0
                        ? "Private"
                        : `Shared with ${document.shareCount} ${document.shareCount === 1 ? "person" : "people"}`}
                    </span>
                    <span className="muted doc-time"><LocalTime iso={document.updatedAt} /></span>
                  </Link>
                  <button
                    className="button quiet"
                    disabled={!!busy}
                    aria-label={`Delete ${document.title}`}
                    onClick={() => remove(document)}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="shared-heading">
          <h2 id="shared-heading">Shared with you</h2>
          {shared.length === 0 ? (
            <p className="empty">Documents that other people share with you appear here.</p>
          ) : (
            <ul className="doc-list shared">
              {shared.map((document) => (
                <li key={document.id}>
                  <Link href={`/documents/${document.id}`} prefetch={false}>
                    <span className="doc-title">{document.title}</span>
                    <span className="muted">
                      From {document.ownerName}
                      <span className="badge">{document.role === "editor" ? "Can edit" : "View only"}</span>
                    </span>
                    <span className="muted doc-time"><LocalTime iso={document.updatedAt} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
