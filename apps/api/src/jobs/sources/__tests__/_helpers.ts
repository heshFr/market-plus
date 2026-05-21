import { vi } from "vitest";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const FIXTURE_DIR = join(__dirname, "..", "__fixtures__");

export function loadFixture(name: string): string {
  return readFileSync(join(FIXTURE_DIR, name), "utf8");
}

export function loadJsonFixture<T = unknown>(name: string): T {
  return JSON.parse(loadFixture(name)) as T;
}

interface MockResponseInit {
  status?: number;
  ok?: boolean;
}

export function mockFetchSequence(
  bodies: Array<{ body: string; init?: MockResponseInit }>,
): void {
  const queue = [...bodies];
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      const next = queue.shift();
      if (!next) {
        return {
          ok: true,
          status: 200,
          text: async () => "",
          json: async () => ({}),
        } as Response;
      }
      const status = next.init?.status ?? 200;
      const ok = next.init?.ok ?? status < 400;
      return {
        ok,
        status,
        text: async () => next.body,
        json: async () => JSON.parse(next.body),
      } as Response;
    }),
  );
}

export function mockFetchOk(body: string): void {
  mockFetchSequence([{ body }]);
}

export function unmockFetch(): void {
  vi.unstubAllGlobals();
}
