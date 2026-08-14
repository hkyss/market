import type { MediaStorage } from "../domain/storage";

/**
 * The second implementation that makes MediaStorage a port rather than an
 * interface with one caller. Tests that exercise the ingest pipeline need no
 * object store running.
 */
export function memoryStorage(): MediaStorage & { keys(): string[] } {
  const objects = new Map<string, Uint8Array>();

  return {
    async put(key, body) {
      objects.set(key, body);
    },
    async remove(key) {
      objects.delete(key);
    },
    async has(key) {
      return objects.has(key);
    },
    keys() {
      return [...objects.keys()];
    }
  };
}
