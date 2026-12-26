import { AppError } from "./errors";

/** Wraps a route handler so every failure becomes a JSON error with the right status. */
export function route<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof AppError) {
        return Response.json({ error: error.message, ...error.details }, { status: error.status });
      }
      console.error(error);
      return Response.json({ error: "Something went wrong. Try again." }, { status: 500 });
    }
  };
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(400, "The request body must be a JSON object.");
  }
  return body as Record<string, unknown>;
}
