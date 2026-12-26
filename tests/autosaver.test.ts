import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import { Autosaver, type SaveState } from "@/lib/autosaver";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function setup(save: (content: string, version: number) => Promise<{ version: number }>) {
  const states: SaveState[] = [];
  const spy = vi.fn(save);
  const saver = new Autosaver({ version: 1, content: "", save: spy, onState: (state) => states.push(state) });
  return { saver, spy, last: () => states.at(-1) };
}

it("combines a burst of edits into one save", async () => {
  const { saver, spy, last } = setup(async (_, version) => ({ version: version + 1 }));
  saver.change("a");
  saver.change("ab");
  expect(last()).toEqual({ kind: "unsaved" });
  await vi.advanceTimersByTimeAsync(800);
  expect(spy.mock.calls).toEqual([["ab", 1]]);
  expect(last()).toEqual({ kind: "saved" });
  expect(saver.hasUnsavedChanges).toBe(false);
});

it("never overlaps saves, and saves edits made during one with the new version", async () => {
  let finish = () => {};
  const { saver, spy } = setup(
    (_, version) => new Promise((resolve) => { finish = () => resolve({ version: version + 1 }); }),
  );
  saver.change("a");
  await vi.advanceTimersByTimeAsync(800);
  saver.change("ab");
  await vi.advanceTimersByTimeAsync(2000);
  expect(spy).toHaveBeenCalledTimes(1);
  finish();
  await vi.advanceTimersByTimeAsync(0);
  expect(spy.mock.calls).toEqual([["a", 1], ["ab", 2]]);
});

it("keeps edits after an outage and retries", async () => {
  let online = false;
  const { saver, spy, last } = setup(async (_, version) => {
    if (!online) throw new ApiError(0, "offline");
    return { version: version + 1 };
  });
  saver.change("a");
  await vi.advanceTimersByTimeAsync(800);
  expect(last()).toEqual({ kind: "error", message: "offline" });
  expect(saver.hasUnsavedChanges).toBe(true);
  online = true;
  await vi.advanceTimersByTimeAsync(5000);
  expect(spy).toHaveBeenCalledTimes(2);
  expect(last()).toEqual({ kind: "saved" });
});

it("stops on a conflict until the user chooses to overwrite", async () => {
  const { saver, spy, last } = setup(async (_, version) => {
    if (version < 7) throw new ApiError(409, "conflict", { currentVersion: 7 });
    return { version: version + 1 };
  });
  saver.change("mine");
  await vi.advanceTimersByTimeAsync(800);
  expect(last()).toEqual({ kind: "conflict", currentVersion: 7 });
  saver.change("mine again");
  await vi.advanceTimersByTimeAsync(10_000);
  expect(spy).toHaveBeenCalledTimes(1);
  await saver.overwrite(7);
  expect(spy).toHaveBeenLastCalledWith("mine again", 7);
  expect(last()).toEqual({ kind: "saved" });
});
