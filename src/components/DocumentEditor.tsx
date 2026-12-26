"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { Autosaver, type SaveState } from "@/lib/autosaver";
import type { DocumentDetail, User } from "@/lib/types";
import { ShareDialog } from "./ShareDialog";
import { Toolbar } from "./Toolbar";
import { UserMenu } from "./UserMenu";

const SAVE_LABEL: Record<SaveState["kind"], string> = {
  saved: "Saved",
  unsaved: "Unsaved changes",
  saving: "Saving…",
  error: "Not saved",
  conflict: "Not saved",
};

interface Props {
  initial: DocumentDetail;
  user: User;
  people: User[];
}

export function DocumentEditor({ initial, user, people }: Props) {
  const router = useRouter();
  const canEdit = initial.role !== "viewer";
  const path = `/api/documents/${initial.id}`;
  const [saveState, setSaveState] = useState<SaveState>({ kind: "saved" });
  const [sharing, setSharing] = useState(false);
  const saver = useRef<Autosaver | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: !canEdit },
      }),
    ],
    content: initial.content,
    editable: canEdit,
    immediatelyRender: false, // the editor needs a browser DOM
    editorProps: { attributes: { class: "prose", "aria-label": "Document content" } },
    onUpdate: ({ editor }) => saver.current?.change(editor.getHTML()),
  });

  useEffect(() => {
    if (!editor || !canEdit) return;
    const current = new Autosaver({
      version: initial.version,
      // The editor's own serialization, so merely opening a document never saves it.
      content: editor.getHTML(),
      save: (content, baseVersion) => api("PATCH", path, { content, baseVersion }),
      onState: setSaveState,
    });
    saver.current = current;
    const warn = (event: BeforeUnloadEvent) => {
      if (!current.hasUnsavedChanges) return;
      void current.flush();
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      void current.flush(); // in-app navigation: the request outlives this component
    };
    // `initial` is only the starting point; later server renders must not reset the saver.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, canEdit, path]);

  async function goBack() {
    await saver.current?.flush();
    if (saver.current?.hasUnsavedChanges && !window.confirm("Your latest changes are not saved. Leave anyway?")) {
      return;
    }
    saver.current?.discard();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="page editor-page">
      <header className="topbar">
        <button className="button quiet" onClick={goBack}>← Documents</button>
        <TitleField path={path} initialTitle={initial.title} canEdit={canEdit} />
        {canEdit && (
          <span className="save-state" role="status" data-state={saveState.kind}>
            {SAVE_LABEL[saveState.kind]}
          </span>
        )}
        <span className="spacer" />
        {initial.role === "owner" ? (
          <button className="button primary" onClick={() => setSharing(true)}>Share</button>
        ) : (
          <span className="muted shared-by">
            Shared by {initial.owner.name}
            <span className="badge">{canEdit ? "Can edit" : "View only"}</span>
          </span>
        )}
        <UserMenu user={user} beforeLeave={async () => saver.current?.flush()} />
      </header>

      {canEdit && editor && <Toolbar editor={editor} />}

      {saveState.kind === "error" && (
        <div className="banner" role="alert">
          <span>Your latest changes are not saved. {saveState.message}</span>
          <button className="button" onClick={() => saver.current?.flush()}>Try again</button>
        </div>
      )}
      {saveState.kind === "conflict" && (
        <div className="banner" role="alert">
          <span>Someone else changed this document while you were editing. Which version do you want to keep?</span>
          <button className="button" onClick={() => saver.current?.overwrite(saveState.currentVersion)}>
            Keep mine
          </button>
          <button
            className="button"
            onClick={() => {
              saver.current?.discard();
              window.location.reload();
            }}
          >
            Load theirs
          </button>
        </div>
      )}

      <main className="canvas">
        <div className="paper">
          {editor ? <EditorContent editor={editor} /> : <p className="muted">Loading document…</p>}
        </div>
      </main>

      {sharing && (
        <ShareDialog
          documentId={initial.id}
          owner={initial.owner}
          people={people}
          onClose={() => setSharing(false)}
        />
      )}
    </div>
  );
}

function TitleField({ path, initialTitle, canEdit }: { path: string; initialTitle: string; canEdit: boolean }) {
  const [saved, setSaved] = useState(initialTitle);
  const [title, setTitle] = useState(initialTitle);
  const [error, setError] = useState("");

  async function commit() {
    if (title === saved) return;
    try {
      const result = await api<{ title: string }>("PATCH", path, { title });
      setSaved(result.title);
      setTitle(result.title);
      setError("");
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  if (!canEdit) return <h1 className="title-text">{title}</h1>;
  return (
    <>
      <input
        className="title-input"
        aria-label="Document title"
        maxLength={200}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onFocus={(event) => title === "Untitled document" && event.target.select()}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      {error && <span className="error" role="alert">Title not saved. {error}</span>}
    </>
  );
}
