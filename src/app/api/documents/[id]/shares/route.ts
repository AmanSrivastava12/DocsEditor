import { getDb } from "@/lib/db";
import { listShares, shareDocument } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { readJson, route } from "@/lib/http";
import { requireUser } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

export const GET = route(async (_request: Request, { params }: Context) => {
  const user = await requireUser();
  return Response.json({ shares: await listShares(await getDb(), user.id, (await params).id) });
});

export const POST = route(async (request: Request, { params }: Context) => {
  const user = await requireUser();
  const { id } = await params;
  const { email, role } = await readJson(request);
  if (typeof email !== "string" || !email.includes("@")) throw new AppError(400, "Enter an email address.");
  if (role !== "viewer" && role !== "editor") throw new AppError(400, "The role must be viewer or editor.");
  const db = await getDb();
  await shareDocument(db, user.id, id, email, role);
  return Response.json({ shares: await listShares(db, user.id, id) });
});
