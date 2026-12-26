import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import { findUser } from "./documents";
import { AppError } from "./errors";
import type { User } from "./types";

// Mocked login: anyone may sign in as a demo user, but the cookie is signed so a
// session cannot be forged by editing it.
const COOKIE = "session";
const MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

function sign(payload: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret && process.env.DATABASE_URL) {
    throw new Error("SESSION_SECRET must be set when DATABASE_URL is set.");
  }
  return createHmac("sha256", secret || "local-development-only").update(payload).digest("hex");
}

export async function startSession(userId: string) {
  const payload = `${userId}.${Date.now() + MAX_AGE_SECONDS * 1000}`;
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(process.env.VERCEL),
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function getCurrentUser(): Promise<User | null> {
  const parts = (await cookies()).get(COOKIE)?.value.split(".") ?? [];
  if (parts.length !== 3) return null;
  const [userId, expires, signature] = parts;
  const expected = Buffer.from(sign(`${userId}.${expires}`));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  if (Number(expires) < Date.now()) return null;
  return findUser(await getDb(), userId);
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new AppError(401, "Your session has ended. Sign in again.");
  return user;
}
