import { notFound, redirect } from "next/navigation";
import { DocumentEditor } from "@/components/DocumentEditor";
import { getDb } from "@/lib/db";
import { getDocument, listUsers } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { getCurrentUser } from "@/lib/session";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = await getDb();
  const document = await getDocument(db, user.id, (await params).id).catch((error) => {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  });
  const people = document.role === "owner" ? (await listUsers(db)).filter((person) => person.id !== user.id) : [];
  return <DocumentEditor key={document.id} initial={document} user={user} people={people} />;
}
