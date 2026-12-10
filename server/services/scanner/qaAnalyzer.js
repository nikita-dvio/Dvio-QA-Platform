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
    const key = [
      f.code || f.title,
      f.elementUrl || "",
      f.pageUrl || "",
      f.category,
    ].join("|");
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

  const headingHierarchy = websiteData.headingHierarchy || [];
  if (headingHierarchy.length > 1) {
    const skippedLevels = [];
    let previousLevel = 0;
    headingHierarchy.forEach((heading, index) => {
      if (index === 0) {
        previousLevel = heading.level;
        return;
      }
      if (heading.level > previousLevel + 1) {
        skippedLevels.push({
          from: previousLevel,
          to: heading.level,
          text: heading.text,
        });
      }
      previousLevel = heading.level;
    });

    if (skippedLevels.length > 0) {
      add({
        code: "heading-level-skipped",
        category: "SEO",
        severity: "low",
        title: "Heading hierarchy skips one or more levels",
        description: "A lower-level heading follows a heading that is two or more levels higher. This may make page structure harder to understand.",
        affectedCount: skippedLevels.length,
        evidence: skippedLevels
          .slice(0, 5)
          .map((item) => `H${item.from} -> H${item.to}: ${item.text || "(empty)"}`)
          .join("\n"),
        recommendation: "Use heading levels in sequence, for example H1, then H2, then H3.",
      });
    }
  }

  if (!websiteData.canonical) {
    add({
      code: "missing-canonical",
      category: "SEO",
      severity: "medium",
      title: "Canonical URL is missing",
      description: "The page does not declare a canonical URL, so search engines may need to infer the preferred page address.",
      evidence: '<link rel="canonical"> was not found in the document <head>.',
      recommendation: "Add a canonical link that points to the preferred version of this page.",
    });
  } else {
    try {
      const canonicalUrl = new URL(websiteData.canonical, pageUrl);
      const pageUrlWithoutHash = new URL(pageUrl);
      pageUrlWithoutHash.hash = "";
      canonicalUrl.hash = "";
      const canonicalNormalized = canonicalUrl.href.replace(/\/$/, "");
      const pageNormalized = pageUrlWithoutHash.href.replace(/\/$/, "");
      if (canonicalNormalized !== pageNormalized) {
        add({
          code: "canonical-different-page",
          category: "SEO",
          severity: "medium",
          title: "Canonical URL points to a different page",
          description: "The declared canonical URL does not match the currently inspected page URL.",
          evidence: `Rendered page: ${pageNormalized}\nCanonical: ${canonicalNormalized}`,
          recommendation: "Use the preferred final page URL in the canonical link unless this page intentionally represents duplicate content.",
        });
      }
    } catch {
      add({
        code: "invalid-canonical",
        category: "SEO",
        severity: "medium",
        title: "Canonical URL is invalid",
        description: "The canonical link cannot be interpreted as a valid URL.",
        evidence: `Canonical value: ${websiteData.canonical}`,
        recommendation: "Replace the canonical value with an absolute or valid relative HTTP(S) URL.",
      });
    }
  }

  const jsonLdScripts = websiteData.jsonLdScripts || [];
  if (jsonLdScripts.length > 0) {
    const detectedTypes = new Set();

    jsonLdScripts.forEach((raw, index) => {
      if (!raw) {
        add({
          code: "jsonld-empty",
          category: "Structured Data",
          severity: "medium",
          title: "JSON-LD block is empty",
          description: `JSON-LD block ${index + 1} is empty and provides no structured-data meaning.`,
          evidence: `JSON-LD block ${index + 1} has no content.`,
          recommendation: "Remove the empty block or add valid structured data.",
        });
        return;
      }

      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (error) {
        add({
          code: "jsonld-invalid-json",
          category: "Structured Data",
          severity: "high",
          title: "JSON-LD contains invalid JSON",
          description: `JSON-LD block ${index + 1} cannot be parsed because it contains invalid JSON syntax.`,
          evidence: `JSON parsing error: ${error.message}`,
          recommendation: "Fix the JSON-LD syntax, then validate it again.",
        });
        return;
      }

      const roots = Array.isArray(parsed) ? parsed : [parsed];
      roots.forEach((root) => {
        if (!root || typeof root !== "object" || Array.isArray(root)) return;

        if (!root["@context"]) {
          add({
            code: "jsonld-missing-context",
            category: "Structured Data",
            severity: "medium",
            title: "JSON-LD is missing @context",
            description: `JSON-LD block ${index + 1} does not declare an @context.`,
            evidence: "A top-level @context property was not found.",
            recommendation: 'Add a context such as "@context": "https://schema.org".',
          });
        }

        const graph = Array.isArray(root["@graph"]) ? root["@graph"] : [root];
        graph.forEach((node) => {
          if (!node || typeof node !== "object") return;
          if (!node["@type"]) {
            add({
              code: "jsonld-missing-type",
              category: "Structured Data",
              severity: "medium",
              title: "JSON-LD node is missing @type",
              description: `JSON-LD block ${index + 1} contains a structured-data node without an @type.`,
              evidence: "A structured-data object had no @type property.",
              recommendation: "Add the appropriate schema.org @type to each structured-data node.",
            });
            return;
          }

          const types = Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]];
          types.forEach((type) => {
            if (typeof type === "string") detectedTypes.add(type);
          });
        });
      });
    });

    if (detectedTypes.size > 0) {
      add({
        code: "jsonld-types-detected",
        category: "Structured Data",
        severity: "info",
        title: "JSON-LD schema types detected",
        description: "Valid JSON-LD nodes with detected schema types were found.",
        evidence: [...detectedTypes].join(", "),
        recommendation: "Confirm that the detected schema types match the purpose and content of this page.",
      });
    }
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

  const brokenImages = (websiteData.images || []).filter((img) => img.broken);
  if (brokenImages.length > 0) {
    const sources = [...new Set(brokenImages.map((img) => img.src).filter(Boolean))];
    add({
      code: "broken-images",
      category: "Accessibility",
      severity: "high",
      title: "Images failed to load",
      description: `${plural(brokenImages.length, "image failed", "images failed")} to load or returned a missing image resource.`,
      affectedCount: brokenImages.length,
      evidence: sources.slice(0, 5).join("\n") + (sources.length > 5 ? `\n…and ${sources.length - 5} more` : ""),
      recommendation: "Restore or replace the missing image files and update incorrect image URLs.",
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
