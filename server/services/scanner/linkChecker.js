import { isSafePublicUrl } from "./urlSafety.js";
import { checkHttpStatus } from "./safeHttpChecker.js";

const MAX_UNIQUE_LINKS = 80;
const CONCURRENCY = 6;

const normalize = (value) => {
  try {
    const url = new URL(value);
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
};

const runPool = async (items, worker, size) => {
  const out = new Array(items.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (cursor < items.length) {
        const i = cursor++;
        out[i] = await worker(items[i]);
      }
    })
  );
  return out;
};

/**
 * Checks every UNIQUE http(s) destination once. Each result carries
 * `occurrences` (how many anchors pointed at it) and the first link text,
 * so the same broken URL is never reported twice.
 */
export const analyzeLinks = async (links = []) => {
  const grouped = new Map();
  let skipped = 0;

  for (const link of links) {
    const key = normalize(link.url);
    if (!key || !/^https?:/i.test(key)) {
      skipped++; // mailto:, tel:, javascript:, etc.
      continue;
    }
    const entry = grouped.get(key);
    if (entry) {
      entry.occurrences++;
      if (!entry.text && link.text) entry.text = link.text;
    } else {
      grouped.set(key, { url: key, text: link.text || "", occurrences: 1 });
    }
  }

  const unique = Array.from(grouped.values());
  const toCheck = unique.slice(0, MAX_UNIQUE_LINKS);

  const results = await runPool(
    toCheck,
    async (link) => {
      const safe = await isSafePublicUrl(link.url);
      if (!safe) return { ...link, status: "blocked", statusCode: null };
      const result = await checkHttpStatus(link.url);
      return { ...link, ...result };
    },
    CONCURRENCY
  );

  const count = (status) => results.filter((l) => l.status === status).length;

  return {
    totalLinks: unique.length,
    checkedLinks: results.length,
    notCheckedLinks: unique.length - results.length,
    skippedLinks: skipped,
    workingLinks: count("working"),
    brokenLinks: count("broken_link"),
    blockedLinks: count("blocked"),
    results,
  };
};
