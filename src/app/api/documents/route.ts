import { getDb } from "@/lib/db";
import { createDocument, listDocuments } from "@/lib/documents";
import { route } from "@/lib/http";
import { requireUser } from "@/lib/session";

export const GET = route(async () => {
  const user = await requireUser();
  return Response.json({ documents: await listDocuments(await getDb(), user.id) });
});

export const POST = route(async () => {
  const user = await requireUser();
  return Response.json({ id: await createDocument(await getDb(), user.id) }, { status: 201 });
});
