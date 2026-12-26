import { LoginForm } from "@/components/LoginForm";
import { getDb } from "@/lib/db";
import { listUsers } from "@/lib/documents";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  return (
    <main className="login">
      <h1>Ajaia Docs</h1>
      <p>Choose a demo account. No password needed.</p>
      <LoginForm users={await listUsers(await getDb())} />
      <p className="muted hint">
        Anyone with this link can use these accounts, so don&apos;t add private information. To use two
        accounts at once, open the second in a private window.
      </p>
    </main>
  );
}
