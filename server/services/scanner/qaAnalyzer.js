import { analyzeLinks } from "./linkChecker.js";

// Sites commonly answer bots with these codes; the link itself is fine.
const BOT_RESTRICTED = new Set([401, 403, 405, 429, 999]);

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const hostOf = (url) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

/**
 * Removes repeated findings. Two findings are the same issue when they share
 * the same code (or title) AND the same element/URL.
 */
export const dedupeFindings = (findings) => {
  const seen = new Map();
  for (const f of findings) {
    const key = [f.code || f.title, f.elementUrl || "", f.category].join("|");
    const existing = seen.get(key);
    if (!existing) {
      seen.set(key, f);
    } else {
      existing.affectedCount = (existing.affectedCount || 1) + (f.affectedCount || 1);
    }
  }
  return Array.from(seen.values());
};

export const analyzeWebsite = async (websiteData) => {
  const findings = [];
  const pageUrl = websiteData.finalUrl;
  const add = (finding) => findings.push({ pageUrl, affectedCount: 1, ...finding });

  /* ---------------- SEO ---------------- */
  const title = (websiteData.title || "").trim();
  if (!title) {
    add({
      code: "missing-title",
      category: "SEO",
      severity: "high",
      title: "Page title is missing",
      description:
        "The page has no <title> element. Search engines and browser tabs use it as the main label for the page.",
      evidence: "<title></title> was not found or is empty in the document <head>.",
      recommendation: "Add a unique, descriptive title of roughly 30–60 characters.",
      target: { type: "top" },
    });
  } else if (title.length < 10 || title.length > 65) {
    add({
      code: "title-length",
      category: "SEO",
      severity: "low",
      title: title.length < 10 ? "Page title is too short" : "Page title is too long",
      description: `The title is ${title.length} characters long, outside the recommended 30–60 character range, so it may be unclear or truncated in search results.`,
      evidence: `<title>${title}</title>`,
      recommendation: "Rewrite the title to be 30–60 characters and describe the page's main topic.",
    });
  }

  const meta = (websiteData.metaDescription || "").trim();
  if (!meta) {
    add({
      code: "missing-meta-description",
      category: "SEO",
      severity: "medium",
      title: "Meta description is missing",
      description:
        "No meta description was found. Search engines may show an arbitrary snippet instead of a message you control.",
      evidence: '<meta name="description"> was not found in the document <head>.',
      recommendation: "Add a meta description of about 70–160 characters that summarises the page.",
    });
  } else if (meta.length < 50 || meta.length > 170) {
    add({
      code: "meta-description-length",
      category: "SEO",
      severity: "low",
      title: "Meta description length is not optimal",
      description: `The meta description is ${meta.length} characters; 70–160 characters displays best in search results.`,
      evidence: `<meta name="description" content="${meta.slice(0, 120)}${meta.length > 120 ? "…" : ""}">`,
      recommendation: "Edit the description so it is concise and fully visible in search results.",
    });
  }

  const h1Count = websiteData.headings?.length || 0;
  if (h1Count === 0) {
    add({
      code: "missing-h1",
      category: "SEO",
      severity: "medium",
      title: "Main heading (H1) is missing",
      description: "The page has no H1 element, so its main topic is not clearly defined for users, screen readers and search engines.",
      evidence: "No <h1> element exists in the rendered page.",
      recommendation: "Add exactly one H1 that describes the page's primary purpose.",
      target: { type: "top" },
    });
  } else if (h1Count > 1) {
    add({
      code: "multiple-h1",
      category: "SEO",
      severity: "low",
      title: "Multiple main headings (H1) found",
      description: `${h1Count} H1 elements were found. A single H1 keeps the heading hierarchy clear.`,
      affectedCount: h1Count,
      evidence: websiteData.headings.slice(0, 5).map((h, i) => `${i + 1}. ${h || "(empty)"}`).join("\n"),
      recommendation: "Keep one H1 for the page topic and change the others to H2 or lower.",
      target: { type: "issue", code: "multiple-h1" },
    });
  }

  /* ---------------- Accessibility ---------------- */
  if (!websiteData.lang) {
    add({
      code: "missing-lang",
      category: "Accessibility",
      severity: "medium",
      title: "Page language is not declared",
      description: "The <html> element has no lang attribute, so screen readers may pronounce the content with the wrong language rules.",
      evidence: "<html> has no lang attribute.",
      recommendation: 'Add the language to the root element, for example <html lang="en">.',
    });
  }

  const missingAlt = (websiteData.images || []).filter((img) => !img.hasAlt && !img.decorative);
  if (missingAlt.length > 0) {
    const sources = [...new Set(missingAlt.map((i) => i.src))];
    add({
      code: "images-missing-alt",
      category: "Accessibility",
      severity: "medium",
      title: "Images missing alternative text",
      description: `${plural(missingAlt.length, "image has", "images have")} no alt attribute, so people using screen readers get no description of them.`,
      affectedCount: missingAlt.length,
      evidence: sources.slice(0, 5).join("\n") + (sources.length > 5 ? `\n…and ${sources.length - 5} more` : ""),
      recommendation:
        "Add meaningful alt text to informative images, and an empty alt (alt=\"\") to purely decorative ones.",
      target: { type: "issue", code: "image-no-alt" },
    });
  }

  if (websiteData.emptyLinkCount > 0) {
    add({
      code: "links-without-name",
      category: "Accessibility",
      severity: "medium",
      title: "Links without accessible text",
      description: `${plural(websiteData.emptyLinkCount, "link has", "links have")} no visible text or aria-label, so assistive technology cannot announce where they go.`,
      affectedCount: websiteData.emptyLinkCount,
      evidence: "Anchors with no text, aria-label, title or labelled image.",
      recommendation: "Add descriptive link text or an aria-label (e.g. aria-label=\"Open Instagram profile\").",
      target: { type: "issue", code: "empty-link" },
    });
  }

  if (websiteData.unnamedButtonCount > 0) {
    add({
      code: "buttons-without-name",
      category: "Accessibility",
      severity: "medium",
      title: "Buttons without accessible name",
      description: `${plural(websiteData.unnamedButtonCount, "button has", "buttons have")} no text or aria-label (icon-only buttons are a common cause).`,
      affectedCount: websiteData.unnamedButtonCount,
      evidence: "Buttons with no text, aria-label, title or labelled image.",
      recommendation: "Give every icon-only button an aria-label that describes its action.",
      target: { type: "issue", code: "button-no-name" },
    });
  }

  if (websiteData.unlabeledFieldCount > 0) {
    add({
      code: "form-fields-without-label",
      category: "Accessibility",
      severity: "high",
      title: "Form fields without labels",
      description: `${plural(websiteData.unlabeledFieldCount, "form field has", "form fields have")} no associated label. Users of assistive technology cannot tell what to enter.`,
      affectedCount: websiteData.unlabeledFieldCount,
      evidence: "Inputs with no <label for>, wrapping <label>, aria-label or title.",
      recommendation: "Associate each field with a <label for=\"…\"> or add an aria-label.",
      target: { type: "issue", code: "input-no-label" },
    });
  }

  /* ---------------- Responsive ---------------- */
  if (!websiteData.viewportMeta) {
    add({
      code: "missing-viewport",
      category: "Responsive",
      severity: "high",
      title: "Viewport meta tag is missing",
      description: "Without a viewport meta tag, mobile browsers render the page at desktop width and shrink it, making text tiny.",
      evidence: '<meta name="viewport"> was not found in the document <head>.',
      recommendation: 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.',
    });
  }

  /* ---------------- Performance & errors ---------------- */
  if (websiteData.loadTimeMs > 4000) {
    add({
      code: "slow-load",
      category: "Performance",
      severity: "medium",
      title: "Slow page load",
      description: `The page took about ${(websiteData.loadTimeMs / 1000).toFixed(1)} seconds to finish loading. Pages above 4 seconds lose a large share of visitors.`,
      evidence: `Load event completed after ${websiteData.loadTimeMs} ms.`,
      recommendation: "Compress images, defer non-critical scripts and enable caching/CDN delivery.",
    });
  }

  if (websiteData.consoleErrors?.length > 0) {
    add({
      code: "console-errors",
      category: "Performance",
      severity: "medium",
      title: "JavaScript errors in the browser console",
      description: `${plural(websiteData.consoleErrors.length, "distinct error was", "distinct errors were")} logged while the page loaded. These can break features for visitors.`,
      affectedCount: websiteData.consoleErrors.length,
      evidence: websiteData.consoleErrors.slice(0, 5).join("\n"),
      recommendation: "Open the browser developer console, reproduce the errors and fix the failing scripts.",
    });
  }

  const failedAssets = (websiteData.failedRequests || []).filter((r) => r.type !== "document");
  if (failedAssets.length > 0) {
    add({
      code: "failed-resources",
      category: "Performance",
      severity: "medium",
      title: "Page resources failed to load",
      description: `${plural(failedAssets.length, "resource", "resources")} (images, scripts, styles or fonts) returned an HTTP error while the page loaded.`,
      affectedCount: failedAssets.length,
      evidence: failedAssets.slice(0, 5).map((r) => `HTTP ${r.status} · ${r.type} · ${r.url}`).join("\n"),
      recommendation: "Fix or remove the references to missing files so the page loads completely.",
    });
  }

  /* ---------------- Links (one finding per unique URL) ---------------- */
  const linkReport = await analyzeLinks(websiteData.links || []);

  for (const link of linkReport.results) {
    const where = link.text ? `Link text: "${link.text.slice(0, 80)}"` : "Link has no visible text";
    const reuse = link.occurrences > 1 ? ` It is used ${link.occurrences} times on the page.` : "";

    if (link.status === "broken_link") {
      add({
        code: "broken-link",
        category: "Links",
        severity: "high",
        title: "Broken link (page not found)",
        description: `The destination returned HTTP ${link.statusCode}, so visitors who click it reach an error page.${reuse}`,
        affectedCount: link.occurrences,
        elementUrl: link.url,
        statusCode: link.statusCode,
        evidence: `${where}\nDestination: ${link.url}`,
        recommendation: "Update the link to the correct address or remove it.",
        target: { type: "hrefs", hrefs: [link.url] },
      });
    } else if (link.status === "server_error") {
      add({
        code: "link-server-error",
        category: "Links",
        severity: "high",
        title: "Link destination has a server error",
        description: `The linked server answered with HTTP ${link.statusCode}.${reuse}`,
        affectedCount: link.occurrences,
        elementUrl: link.url,
        statusCode: link.statusCode,
        evidence: `${where}\nDestination: ${link.url}`,
        recommendation: "Check the destination server, then re-test the link.",
        target: { type: "hrefs", hrefs: [link.url] },
      });
    } else if (link.status === "http_error" && !BOT_RESTRICTED.has(link.statusCode)) {
      add({
        code: "link-client-error",
        category: "Links",
        severity: "medium",
        title: "Link returns an HTTP error",
        description: `The destination answered with HTTP ${link.statusCode}.${reuse}`,
        affectedCount: link.occurrences,
        elementUrl: link.url,
        statusCode: link.statusCode,
        evidence: `${where}\nDestination: ${link.url}`,
        recommendation: "Open the link manually and correct or remove it if it is not intended.",
        target: { type: "hrefs", hrefs: [link.url] },
      });
    } else if (link.status === "request_failed") {
      add({
        code: "link-unreachable",
        category: "Links",
        severity: "medium",
        title: "Link destination could not be reached",
        description: `The request to ${hostOf(link.url)} failed (${link.error || "no response"}).${reuse}`,
        affectedCount: link.occurrences,
        elementUrl: link.url,
        evidence: `${where}\nDestination: ${link.url}`,
        recommendation: "Verify the domain and address are correct and that the server is online.",
        target: { type: "hrefs", hrefs: [link.url] },
      });
    }
  }

  const unique = dedupeFindings(findings);

  return {
    totalIssues: unique.length,
    findings: unique,
    linkReport,
  };
};
