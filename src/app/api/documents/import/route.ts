import { getDb } from "@/lib/db";
import { createDocument } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { route } from "@/lib/http";
import { convertFile } from "@/lib/import";
import { MAX_IMPORT_BYTES } from "@/lib/import-config";
import { requireUser } from "@/lib/session";

export const POST = route(async (request: Request) => {
  const user = await requireUser();
  // Refuse oversized uploads before buffering them; allow some multipart overhead.
  if (Number(request.headers.get("content-length")) > MAX_IMPORT_BYTES + 10_000) {
    throw new AppError(413, "That file is larger than 2 MB.");
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new AppError(400, "Choose a file to import.");
  const converted = await convertFile(file.name, Buffer.from(await file.arrayBuffer()));
  return Response.json({ id: await createDocument(await getDb(), user.id, converted) }, { status: 201 });
});
