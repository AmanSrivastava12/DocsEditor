import { getDb } from "@/lib/db";
import { deleteDocument, getDocument, renameDocument, saveContent } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { readJson, route } from "@/lib/http";
import { requireUser } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

export const GET = route(async (_request: Request, { params }: Context) => {
  const user = await requireUser();
  return Response.json({ document: await getDocument(await getDb(), user.id, (await params).id) });
});

/** Accepts either { title } or { content, baseVersion }. */
export const PATCH = route(async (request: Request, { params }: Context) => {
  const user = await requireUser();
  const { id } = await params;
  const { title, content, baseVersion } = await readJson(request);
  if (typeof title === "string") {
    return Response.json(await renameDocument(await getDb(), user.id, id, title));
  }
  if (typeof content === "string" && Number.isInteger(baseVersion)) {
    return Response.json(await saveContent(await getDb(), user.id, id, content, baseVersion as number));
  }
  throw new AppError(400, "Send either a title, or content with its baseVersion.");
});

export const DELETE = route(async (_request: Request, { params }: Context) => {
  const user = await requireUser();
  await deleteDocument(await getDb(), user.id, (await params).id);
  return new Response(null, { status: 204 });
});
