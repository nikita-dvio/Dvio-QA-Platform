import { isSafePublicUrl } from "./urlSafety.js";

const DEFAULT_MAX_PAGES = 500;

const normalizeUrl = (value) => {
  try {
    const url = new URL(value);
    url.hash = "";
    if (url.pathname !== "/" && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.replace(/\/+$/, "");
    }
    return url.toString();
  } catch {
    return null;
  }
};

const extractLocations = (xml) =>
  [...xml.matchAll(/<loc(?:\s[^>]*)?>\s*(?:<!\[CDATA\[([\s\S]*?)\]\]>|([^<]*))\s*<\/loc>/gi)]
    .map((match) => (match[1] || match[2] || "").trim())
    .filter(Boolean);

const sameWebsite = (a, b) => {
  try {
    const left = new URL(a);
    const right = new URL(b);
    const normalizeHost = (host) => host.replace(/^www\./i, "").toLowerCase();
    return normalizeHost(left.hostname) === normalizeHost(right.hostname);
  } catch {
    return false;
  }
};

export const discoverSitemapPages = async (websiteUrl, maxPages = DEFAULT_MAX_PAGES) => {
  const safeMaxPages = Number.isInteger(maxPages) && maxPages > 0 ? maxPages : DEFAULT_MAX_PAGES;
  const origin = new URL(websiteUrl).origin;
  const sitemapUrl = `${origin}/sitemap.xml`;
  const queue = [sitemapUrl];
  const visited = new Set();
  const pages = new Map();
  const startingPage = normalizeUrl(websiteUrl);
  if (startingPage) pages.set(startingPage, true);

  while (queue.length > 0 && visited.size < safeMaxPages) {
    const current = normalizeUrl(queue.shift());
    if (!current || visited.has(current)) continue;
    visited.add(current);

    if (!(await isSafePublicUrl(current))) continue;

    let xml;
    try {
      const response = await fetch(current, {
        headers: { "User-Agent": "DViO-QA-Sitemap-Reader/1.0" },
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) continue;
      xml = await response.text();
    } catch {
      continue;
    }

    const locations = extractLocations(xml);
    const isSitemapIndex = /<sitemapindex\b/i.test(xml);

    for (const location of locations) {
      const normalized = normalizeUrl(location);
      if (!normalized) continue;

      if (isSitemapIndex) {
        if (sameWebsite(normalized, websiteUrl) && await isSafePublicUrl(normalized)) queue.push(normalized);
      } else if (sameWebsite(normalized, websiteUrl)) {
        pages.set(normalized, true);
        if (pages.size >= safeMaxPages) break;
      }
    }
  }

  return {
    sitemapUrl,
    source: pages.size > 0 ? "sitemap.xml" : "starting-page-fallback",
    urls: [...pages.keys()].slice(0, safeMaxPages),
  };
};
