import { ApiError, errorMessage } from "./api-client";

export type SaveState =
  | { kind: "saved" | "unsaved" | "saving" }
  | { kind: "error"; message: string }
  | { kind: "conflict"; currentVersion: number };

interface Options {
  version: number;
  content: string;
  save: (content: string, baseVersion: number) => Promise<{ version: number }>;
  onState: (state: SaveState) => void;
  delay?: number;
  retryDelay?: number;
}

/**
 * Debounces edits and sends one save at a time. Requests never overlap, because each
 * save must name the version that the previous one produced.
 */
export class Autosaver {
  private version: number;
  private savedContent: string;
  private pending: string | null = null;
  private running: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private conflicted = false;

  constructor(private options: Options) {
    this.version = options.version;
    this.savedContent = options.content;
  }

  get hasUnsavedChanges() {
    return this.pending !== null || this.running !== null;
  }

  change(content: string) {
    if (!this.running && content === this.savedContent) {
      this.pending = null;
      clearTimeout(this.timer);
      if (!this.conflicted) this.options.onState({ kind: "saved" });
      return;
    }
    this.pending = content;
    if (this.conflicted) return; // hold edits until the user picks a version
    this.options.onState({ kind: "unsaved" });
    this.schedule(this.options.delay ?? 800);
  }

  /** Saves pending edits now. Resolves once nothing more can be saved. */
  flush(): Promise<void> {
    clearTimeout(this.timer);
    if (!this.running && this.pending !== null && !this.conflicted) {
      this.running = this.run().finally(() => {
        this.running = null;
      });
    }
    return this.running ?? Promise.resolve();
  }

  /** Resolves a conflict by replacing the other person's version with this one. */
  overwrite(currentVersion: number) {
    this.version = currentVersion;
    this.conflicted = false;
    return this.flush();
  }

  /** Drops pending edits, so that reloading does not try to save them. */
  discard() {
    clearTimeout(this.timer);
    this.pending = null;
  }

  private schedule(delay: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), delay);
  }

  private async run() {
    while (this.pending !== null) {
      const content = this.pending;
      this.pending = null;
      this.options.onState({ kind: "saving" });
      try {
        this.version = (await this.options.save(content, this.version)).version;
        this.savedContent = content;
      } catch (error) {
        this.pending ??= content; // keep the newest edits
        clearTimeout(this.timer);
        if (error instanceof ApiError && error.status === 409) {
          this.conflicted = true;
          this.options.onState({
            kind: "conflict",
            currentVersion: Number(error.details.currentVersion),
          });
        } else {
          this.options.onState({ kind: "error", message: errorMessage(error) });
          // Outages may pass; a 4xx such as revoked access will not fix itself.
          const status = error instanceof ApiError ? error.status : 0;
          if (status === 0 || status >= 500) this.schedule(this.options.retryDelay ?? 5000);
        }
        return;
      }
    }
    clearTimeout(this.timer);
    this.options.onState({ kind: "saved" });
  }
}
