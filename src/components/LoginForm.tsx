"use client";

import { useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import type { User } from "@/lib/types";
import { Avatar } from "./Avatar";

export function LoginForm({ users }: { users: User[] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signIn(userId: string) {
    setBusy(true);
    setError("");
    try {
      await api("POST", "/api/session", { userId });
      window.location.assign("/"); // full load, so nothing cached for another user survives
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  }

  return (
    <>
      <ul className="accounts">
        {users.map((user) => (
          <li key={user.id}>
            <button className="account" disabled={busy} onClick={() => signIn(user.id)}>
              <Avatar name={user.name} />
              <span>
                <strong>{user.name}</strong>
                <span className="muted">{user.email}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
