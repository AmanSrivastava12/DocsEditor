"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api-client";
import type { Share, ShareRole, User } from "@/lib/types";
import { Avatar } from "./Avatar";

interface Props {
  documentId: string;
  owner: User;
  /** Other demo accounts, offered as suggestions. */
  people: User[];
  onClose: () => void;
}

export function ShareDialog({ documentId, owner, people, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shares, setShares] = useState<Share[] | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const base = `/api/documents/${documentId}/shares`;

  async function update(method: string, path: string, body?: unknown) {
    setBusy(true);
    setError("");
    try {
      setShares((await api<{ shares: Share[] }>(method, path, body)).shares);
      return true;
    } catch (caught) {
      setError(errorMessage(caught));
      return false;
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    void update("GET", base);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await update("POST", base, { email, role })) setEmail("");
  }

  const available = people.filter((person) => !shares?.some((share) => share.user.id === person.id));

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="share-heading" onClose={onClose}>
      <h2 id="share-heading">Share document</h2>
      <form className="share-form" onSubmit={submit}>
        <input
          type="email"
          required
          list="people"
          placeholder="Email address"
          aria-label="Email address"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <datalist id="people">
          {available.map((person) => (
            <option key={person.id} value={person.email}>{person.name}</option>
          ))}
        </datalist>
        <select aria-label="Access level" value={role} onChange={(event) => setRole(event.target.value as ShareRole)}>
          <option value="editor">Can edit</option>
          <option value="viewer">View only</option>
        </select>
        <button className="button primary" disabled={busy}>Share</button>
      </form>
      {available.length > 0 && (
        <p className="muted hint">Demo accounts: {available.map((person) => person.email).join(", ")}</p>
      )}
      {error && <p className="error" role="alert">{error}</p>}

      <h3>People with access</h3>
      <ul className="people">
        <li>
          <Avatar name={owner.name} />
          <span className="person">
            <strong>{owner.name} (you)</strong>
            <span className="muted">{owner.email}</span>
          </span>
          <span className="muted">Owner</span>
        </li>
        {shares?.map(({ user, role: current }) => (
          <li key={user.id}>
            <Avatar name={user.name} />
            <span className="person">
              <strong>{user.name}</strong>
              <span className="muted">{user.email}</span>
            </span>
            <select
              aria-label={`Access for ${user.name}`}
              value={current}
              disabled={busy}
              onChange={(event) => update("POST", base, { email: user.email, role: event.target.value })}
            >
              <option value="editor">Can edit</option>
              <option value="viewer">View only</option>
            </select>
            <button
              className="button quiet"
              disabled={busy}
              aria-label={`Remove ${user.name}`}
              onClick={() => update("DELETE", `${base}/${user.id}`)}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <div className="dialog-foot">
        <button className="button" onClick={() => dialog.current?.close()}>Done</button>
      </div>
    </dialog>
  );
}
