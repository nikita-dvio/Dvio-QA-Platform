import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const DESKTOP = { width: 1366, height: 768 };
const MOBILE = { width: 375, height: 812 };
const MAX_OVERVIEW_HEIGHT = 2400;
const MAX_EVIDENCE_SHOTS = 14;
const SEVERITY_ORDER = ["critical", "high", "medium", "low", "info"];

const JPEG = { type: "jpeg", quality: 72 };

/**
 * Opens one browser session for a scan. The same page is used for
 * inspection, evidence screenshots and the responsive check, so the
 * DOM we highlight is exactly the DOM we analysed.
 */
export const openInspectionSession = async (websiteUrl, { outputDir }) => {
  await fs.mkdir(outputDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: DESKTOP,
    userAgent:
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 DViO-QA/1.0",
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const failedRequests = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 300));
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err.message).slice(0, 300)));
  page.on("response", (res) => {
    const status = res.status();
    if (status >= 400) {
      failedRequests.push({ url: res.url(), status, type: res.request().resourceType() });
    }
  });

  const close = async () => {
    await browser.close().catch(() => {});
  };

  /** Load the page, collect data and take the overview screenshot. */
  let pageIndex = 0;
  let evidenceIndex = 0;

  const inspect = async (targetUrl = websiteUrl) => {
    pageIndex += 1;
    const response = await page.goto(targetUrl, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });
    const httpStatus = response?.status() || null;
    if (httpStatus && httpStatus >= 400) {
      throw new Error(`HTTP ${httpStatus}: The website returned an error page.`);
    }
    await page.waitForLoadState("load", { timeout: 10000 }).catch(() => {});

    // Scroll through the page so lazy-loaded images are really loaded
    // (otherwise they would be wrongly reported as broken/empty).
    await page.evaluate(async () => {
      const step = window.innerHeight;
      for (let y = 0; y < document.body.scrollHeight && y < 15000; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(400);

    const data = await page.evaluate(() => {
      const text = (el) => (el.innerText || el.textContent || "").trim();
      const hasName = (el) =>
        text(el) ||
        el.getAttribute("aria-label")?.trim() ||
        el.getAttribute("aria-labelledby") ||
        el.getAttribute("title")?.trim() ||
        el.querySelector("img[alt]:not([alt=''])") ||
        el.querySelector("svg title");
      const visible = (el) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
      };
      const mark = (els, code) =>
        els.forEach((el) => el.setAttribute("data-dvio-issue", code));

      const images = Array.from(document.querySelectorAll("img")).map((img) => ({
        src: img.currentSrc || img.src,
        alt: img.getAttribute("alt"),
        hasAlt: img.hasAttribute("alt"),
        decorative: img.getAttribute("role") === "presentation" || img.getAttribute("aria-hidden") === "true",
        visible: visible(img),
        broken: img.complete && img.naturalWidth === 0,
      }));
      mark(
        Array.from(document.querySelectorAll("img")).filter(
          (img) =>
            !img.hasAttribute("alt") &&
            img.getAttribute("role") !== "presentation" &&
            img.getAttribute("aria-hidden") !== "true"
        ),
        "image-no-alt"
      );

      const anchors = Array.from(document.querySelectorAll("a[href]"));
      const links = anchors.map((a) => ({ text: text(a), url: a.href }));
      const emptyLinks = anchors.filter((a) => visible(a) && !hasName(a));
      mark(emptyLinks, "empty-link");

      const buttons = Array.from(document.querySelectorAll("button, [role='button']"));
      const unnamedButtons = buttons.filter((b) => visible(b) && !hasName(b));
      mark(unnamedButtons, "button-no-name");

      const fields = Array.from(
        document.querySelectorAll(
          "input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=image]), select, textarea"
        )
      );
      const unlabeled = fields.filter((f) => {
        if (!visible(f)) return false;
        if (f.getAttribute("aria-label") || f.getAttribute("aria-labelledby") || f.getAttribute("title")) return false;
        if (f.id && document.querySelector(`label[for="${CSS.escape(f.id)}"]`)) return false;
        if (f.closest("label")) return false;
        return true;
      });
      mark(unlabeled, "input-no-label");

      const h1s = Array.from(document.querySelectorAll("h1"));
      if (h1s.length > 1) mark(h1s, "multiple-h1");

      const headingElements = Array.from(document.querySelectorAll("h1, h2, h3, h4, h5, h6"));
      const headingHierarchy = headingElements.map((heading) => ({
        level: Number(heading.tagName.slice(1)),
        text: text(heading),
      }));

      const jsonLdScripts = Array.from(
        document.querySelectorAll('script[type="application/ld+json"]')
      ).map((script) => script.textContent?.trim() || "");

      const nav = performance.getEntriesByType("navigation")[0];

      return {
        title: document.title,
        metaDescription:
          document.querySelector('meta[name="description"]')?.getAttribute("content") || "",
        lang: document.documentElement.getAttribute("lang") || "",
        viewportMeta: document.querySelector('meta[name="viewport"]')?.getAttribute("content") || "",
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") || "",
        headings: h1s.map((h) => text(h)),
        headingHierarchy,
        jsonLdScripts,
        links,
        images,
        emptyLinkCount: emptyLinks.length,
        unnamedButtonCount: unnamedButtons.length,
        unlabeledFieldCount: unlabeled.length,
        loadTimeMs: nav ? Math.round(nav.loadEventEnd || nav.domComplete || 0) : null,
        pageHeight: document.documentElement.scrollHeight,
      };
    });

    // Overview screenshot (top of the page, capped so the report stays readable).
    const overviewFile = `page-${String(pageIndex).padStart(3, "0")}-overview.jpg`;
    await page.screenshot({
      path: path.join(outputDir, overviewFile),
      ...JPEG,
      fullPage: true,
      clip: {
        x: 0,
        y: 0,
        width: DESKTOP.width,
        height: Math.min(data.pageHeight || DESKTOP.height, MAX_OVERVIEW_HEIGHT),
      },
    }).catch(async () => {
      await page.screenshot({ path: path.join(outputDir, overviewFile), ...JPEG });
    });

    return {
      success: true,
      statusCode: response?.status() || null,
      finalUrl: page.url(),
      overviewScreenshot: overviewFile,
      consoleErrors: [...new Set(consoleErrors)],
      failedRequests: dedupeBy(failedRequests, (r) => r.url),
      ...data,
    };
  };

  /**
   * Highlight the elements described by each finding's `target` and save a
   * screenshot. Mutates findings by adding `screenshot` / `evidence`.
   */
  const captureEvidence = async (findings) => {
    const ranked = findings
      .map((f, i) => ({ f, i }))
      .filter(({ f }) => f.target)
      .sort(
        (a, b) =>
          SEVERITY_ORDER.indexOf(a.f.severity) - SEVERITY_ORDER.indexOf(b.f.severity)
      )
      .slice(0, MAX_EVIDENCE_SHOTS);

    let counter = 0;
    for (const { f } of ranked) {
      try {
        const found = await page.evaluate(highlightTargets, f.target);
        if (!found.highlighted) continue;

        await page.waitForTimeout(150);
        counter += 1;
        evidenceIndex += 1;
        const file = `evidence-${String(evidenceIndex).padStart(3, "0")}-${slug(f.code || f.title)}.jpg`;
        await page.screenshot({ path: path.join(outputDir, file), ...JPEG });
        f.screenshot = file;
        f.evidence = f.evidence || found.snippet || "";
      } catch (err) {
        console.warn(`Evidence capture failed for "${f.title}":`, err.message);
      } finally {
        await page.evaluate(clearHighlights).catch(() => {});
      }
    }
  };

  /** Re-render at phone width and look for horizontal overflow. */
  const checkResponsive = async () => {
    await page.setViewportSize(MOBILE);
    await page.waitForTimeout(500);

    const result = await page.evaluate(() => {
      const doc = document.documentElement;
      const overflow = doc.scrollWidth - window.innerWidth;
      let culprit = null;
      if (overflow > 2) {
        for (const el of document.body.querySelectorAll("*")) {
          const r = el.getBoundingClientRect();
          if (r.right > window.innerWidth + 2 && r.width > 0) {
            culprit = el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/)[0] : "");
            break;
          }
        }
      }
      return { overflow, width: doc.scrollWidth, culprit };
    });

    let screenshot = null;
    if (result.overflow > 2) {
      screenshot = "mobile-overflow.jpg";
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: path.join(outputDir, screenshot), ...JPEG });
    }

    await page.setViewportSize(DESKTOP);
    return { ...result, screenshot };
  };

  return { inspect, captureEvidence, checkResponsive, close };
};

/** Backwards-compatible helper used by the older test scripts. */
export const inspectWebsite = async (websiteUrl) => {
  const os = await import("node:os");
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dvio-"));
  let session;
  try {
    session = await openInspectionSession(websiteUrl, { outputDir: dir });
    return await session.inspect();
  } catch (error) {
    return { success: false, error: error.message };
  } finally {
    await session?.close();
  }
};

/* ---------- helpers that run inside the page ---------- */

function highlightTargets(target) {
  const MAX = 6;
  let elements = [];

  if (target.type === "issue") {
    elements = Array.from(document.querySelectorAll(`[data-dvio-issue="${target.code}"]`));
  } else if (target.type === "selector") {
    elements = Array.from(document.querySelectorAll(target.selector));
  } else if (target.type === "hrefs") {
    const wanted = new Set(target.hrefs);
    elements = Array.from(document.querySelectorAll("a[href]")).filter((a) => wanted.has(a.href));
  } else if (target.type === "srcs") {
    const wanted = new Set(target.srcs);
    elements = Array.from(document.querySelectorAll("img")).filter((i) =>
      wanted.has(i.currentSrc || i.src)
    );
  } else if (target.type === "top") {
    window.scrollTo(0, 0);
    return { highlighted: true, snippet: "" };
  }

  const visible = elements.filter((el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 4 && r.height > 4 && s.visibility !== "hidden" && s.display !== "none";
  });
  if (visible.length === 0) return { highlighted: false };

  visible[0].scrollIntoView({ block: "center", inline: "center" });

  const layer = document.createElement("div");
  layer.id = "dvio-highlight-layer";
  layer.style.cssText = "position:absolute;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;";
  visible.slice(0, MAX).forEach((el, i) => {
    const r = el.getBoundingClientRect();
    const box = document.createElement("div");
    box.style.cssText = `position:absolute;left:${r.left + scrollX - 4}px;top:${r.top + scrollY - 4}px;width:${r.width + 8}px;height:${r.height + 8}px;border:3px solid #e11d48;border-radius:4px;background:rgba(225,29,72,.10);box-shadow:0 0 0 3px rgba(225,29,72,.25);`;
    const tag = document.createElement("span");
    tag.textContent = String(i + 1);
    tag.style.cssText = "position:absolute;top:-14px;left:-14px;min-width:24px;height:24px;line-height:24px;text-align:center;border-radius:12px;background:#e11d48;color:#fff;font:700 13px/24px Arial,sans-serif;";
    box.appendChild(tag);
    layer.appendChild(box);
  });
  document.body.appendChild(layer);

  const snippet = visible[0].outerHTML.replace(/\s+/g, " ").slice(0, 220);
  return { highlighted: true, snippet };
}

function clearHighlights() {
  document.getElementById("dvio-highlight-layer")?.remove();
}

/* ---------- small utilities ---------- */

function dedupeBy(list, keyFn) {
  const seen = new Set();
  return list.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function slug(value = "") {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "issue";
}
