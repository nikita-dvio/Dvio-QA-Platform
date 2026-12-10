import Scan from "../models/Scan.js";
import Website from "../models/Website.js";

import { openInspectionSession } from "./scanner/websiteInspector.js";
import { analyzeWebsite, dedupeFindings } from "./scanner/qaAnalyzer.js";
import { generateScanReport } from "./reportGenerator.js";
import { scanDirectory } from "../utils/scanFiles.js";
import { discoverSitemapPages } from "./scanner/sitemapCrawler.js";

const mergeLinkReports = (reports) => {
  const uniqueResults = new Map();
  let skippedLinks = 0;

  reports.forEach((report) => {
    skippedLinks += report.skippedLinks || 0;
    (report.results || []).forEach((result) => {
      const key = result.url;
      const existing = uniqueResults.get(key);
      if (existing) {
        existing.occurrences = (existing.occurrences || 1) + (result.occurrences || 1);
        if (!existing.text && result.text) existing.text = result.text;
      } else {
        uniqueResults.set(key, { ...result });
      }
    });
  });

  const results = [...uniqueResults.values()];
  const count = (status) => results.filter((result) => result.status === status).length;

  return {
    totalLinks: results.length,
    checkedLinks: results.length,
    notCheckedLinks: reports.reduce((sum, report) => sum + (report.notCheckedLinks || 0), 0),
    skippedLinks,
    workingLinks: count("working"),
    brokenLinks: count("broken_link"),
    blockedLinks: count("blocked"),
    results,
  };
};

export const executeScan = async (websiteId, userId) => {
  let scan;
  let session;

  try {
    // 1. Find the website belonging to this user.
    const website = await Website.findOne({ _id: websiteId, owner: userId });
    if (!website) throw new Error("Website not found or access denied.");

    // 2. Create a scan record (its id names the evidence folder).
    scan = await Scan.create({
      website: website._id,
      initiatedBy: userId,
      status: "running",
      scanType: "full",
      startedAt: new Date(),
    });
    const scanDir = scanDirectory(scan._id);

    // 3. Discover all pages declared in the website's sitemap.
    const sitemap = await discoverSitemapPages(
      website.url,
      Number.parseInt(process.env.SITEMAP_MAX_PAGES || "500", 10)
    );

    // 4. Inspect every sitemap page and keep the browser open for evidence.
    session = await openInspectionSession(website.url, { outputDir: scanDir });
    const findings = [];
    const linkReports = [];
    const pages = [];

    for (const pageUrl of sitemap.urls) {
      try {
        const websiteData = await session.inspect(pageUrl);
        const report = await analyzeWebsite(websiteData);
        const pageFindings = report.findings.map((finding) => ({
          ...finding,
          pageUrl: finding.pageUrl || websiteData.finalUrl,
        }));

        await session.captureEvidence(pageFindings);
        findings.push(...pageFindings);
        linkReports.push(report.linkReport);

        const issueCount = pageFindings.length;
        pages.push({
          url: pageUrl,
          finalUrl: websiteData.finalUrl,
          statusCode: websiteData.statusCode,
          title: websiteData.title,
          issueCount,
          jsonLdTypes: [...new Set(
            pageFindings
              .filter((finding) => finding.code === "jsonld-types-detected")
              .flatMap((finding) => String(finding.evidence || "").split(",").map((value) => value.trim()).filter(Boolean))
          )],
          screenshot: websiteData.overviewScreenshot,
        });
      } catch (pageError) {
        const failedFinding = {
          code: "page-inspection-failed",
          category: "Links",
          severity: "high",
          title: "Sitemap page could not be inspected",
          description: "The page declared in sitemap.xml could not be loaded by the browser.",
          affectedCount: 1,
          pageUrl,
          evidence: pageError.message,
          recommendation: "Check the URL, server availability, HTTPS certificate, redirect, and bot access.",
        };
        findings.push(failedFinding);
        pages.push({
          url: pageUrl,
          finalUrl: pageUrl,
          statusCode: null,
          title: "",
          issueCount: 1,
          jsonLdTypes: [],
          screenshot: null,
        });
      }
    }

    await session.close();
    session = null;

    // 5. De-duplicate within each page, preserving separate page-level findings.
    let finalFindings = dedupeFindings(findings).map(({ target, ...rest }) => rest);
    const linkReport = mergeLinkReports(linkReports);

    const count = (sev) => finalFindings.filter((f) => f.severity === sev).length;

    scan.summary = {
      totalPages: pages.length,
      totalIssues: finalFindings.length,
      imageIssues: finalFindings
        .filter((f) => f.code === "images-missing-alt")
        .reduce((sum, f) => sum + (f.affectedCount || 1), 0),
      criticalIssues: count("critical"),
      majorIssues: count("high"),
      minorIssues: count("medium") + count("low"),
    };

    scan.linkSummary = {
      totalLinks: linkReport.totalLinks,
      checkedLinks: linkReport.checkedLinks,
      notCheckedLinks: linkReport.notCheckedLinks,
      skippedLinks: linkReport.skippedLinks,
      workingLinks: linkReport.workingLinks,
      brokenLinks: linkReport.brokenLinks,
      blockedLinks: linkReport.blockedLinks,
    };

    scan.pages = pages;
    scan.findings = finalFindings.map((item) => ({
      ...item,
      pageUrl: item.pageUrl || pages[0]?.finalUrl,
    }));
    scan.pageScreenshot = pages[0]?.screenshot || null;
    scan.status = "completed";
    scan.completedAt = new Date();

    // 8. Build the Word report (a failure here must not lose the scan).
    try {
      scan.reportFile = await generateScanReport({
        scan,
        website,
        scanDir,
        fileName: "report.docx",
      });
      scan.reportGeneratedAt = new Date();
    } catch (err) {
      console.error("Report generation failed:", err);
    }

    await scan.save();

    website.lastScannedAt = scan.completedAt;
    await website.save();

    return scan;
  } catch (error) {
    if (scan) {
      scan.status = "failed";
      scan.errorMessage = error.message;
      scan.completedAt = new Date();
      await scan.save();
    }
    throw error;
  } finally {
    await session?.close();
  }
};
