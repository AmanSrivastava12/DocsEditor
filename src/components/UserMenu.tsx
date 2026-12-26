"use client";

import { api } from "@/lib/api-client";
import type { User } from "@/lib/types";
import { Avatar } from "./Avatar";

export function UserMenu({ user, beforeLeave }: { user: User; beforeLeave?: () => Promise<void> }) {
  async function signOut() {
    await beforeLeave?.();
    await api("DELETE", "/api/session").catch(() => {});
    window.location.assign("/login");
  }
  return (
    <div className="user-menu">
      <Avatar name={user.name} />
      <span className="user-name">{user.name}</span>
      <button className="button quiet" onClick={signOut}>Switch user</button>
    </div>
  );
}
