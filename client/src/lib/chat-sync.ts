import { getChatChanges, type FeatureItem } from './api';

// Re-read a few seconds of history so a write that landed mid-request is not missed.
const OVERLAP_MS = 5_000;

/** Keeps a local copy of the chat and downloads only what changed. */
export function createChatSync(token: string) {
  let cache = new Map<string, FeatureItem>();
  let since: string | undefined;
  let queue: Promise<unknown> = Promise.resolve();

  function reset(): void {
    cache = new Map();
    since = undefined;
  }

  async function pullOnce(): Promise<FeatureItem[] | null> {
    const startedWith = cache;
    const result = await getChatChanges(token, since);
    // The chat was locked while this request was in flight.
    if (startedWith !== cache) return null;

    let changed = since === undefined;
    for (const item of result.items) {
      if (cache.get(item.id)?.updatedAt !== item.updatedAt) changed = true;
      cache.set(item.id, item);
    }
    if (result.ids) {
      const alive = new Set(result.ids);
      for (const id of cache.keys()) if (!alive.has(id)) { cache.delete(id); changed = true; }
      // Something is missing locally, so start over on the next poll.
      if (result.ids.some((id) => !cache.has(id))) since = undefined;
      else since = new Date(Date.parse(result.syncedAt) - OVERLAP_MS).toISOString();
    } else since = new Date(Date.parse(result.syncedAt) - OVERLAP_MS).toISOString();

    return changed ? [...cache.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : null;
  }

  // One request at a time, so an older response can never overwrite a newer one.
  function pull(): Promise<FeatureItem[] | null> {
    const next = queue.then(pullOnce, pullOnce);
    queue = next.catch(() => undefined);
    return next;
  }

  return { pull, reset };
}
