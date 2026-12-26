import { getDb } from "@/lib/db";
import { findUser } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { readJson, route } from "@/lib/http";
import { endSession, startSession } from "@/lib/session";

export const POST = route(async (request: Request) => {
  const { userId } = await readJson(request);
  const user = typeof userId === "string" ? await findUser(await getDb(), userId) : null;
  if (!user) throw new AppError(400, "Unknown demo account.");
  await startSession(user.id);
  return Response.json({ user });
});

export const DELETE = route(async () => {
  await endSession();
  return new Response(null, { status: 204 });
});
