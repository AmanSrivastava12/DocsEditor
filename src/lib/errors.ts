/** An expected failure whose message is safe to show to the user. */
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}
