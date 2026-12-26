import { getDb } from "@/lib/db";
import { listShares, removeShare } from "@/lib/documents";
import { route } from "@/lib/http";
import { requireUser } from "@/lib/session";

type Context = { params: Promise<{ id: string; userId: string }> };

export const DELETE = route(async (_request: Request, { params }: Context) => {
  const user = await requireUser();
  const { id, userId } = await params;
  const db = await getDb();
  await removeShare(db, user.id, id, userId);
  return Response.json({ shares: await listShares(db, user.id, id) });
});
