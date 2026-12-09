import Scan from "../models/Scan.js";
import Website from "../models/Website.js";

import { openInspectionSession } from "./scanner/websiteInspector.js";
import { analyzeWebsite, dedupeFindings } from "./scanner/qaAnalyzer.js";
import { generateScanReport } from "./reportGenerator.js";
import { scanDirectory } from "../utils/scanFiles.js";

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

    // 3. Inspect the page and keep the browser open for evidence capture.
    session = await openInspectionSession(website.url, { outputDir: scanDir });
    const websiteData = await session.inspect();

    // 4. Analyse (rules + link checks, de-duplicated).
    const report = await analyzeWebsite(websiteData);
    let findings = report.findings;

    // 5. Screenshots: highlight each problem on the real page.
    await session.captureEvidence(findings);

    // 6. Mobile layout check (adds a Responsive finding with its own screenshot).
    try {
      const mobile = await session.checkResponsive();
      if (mobile.overflow > 2) {
        findings.push({
          code: "mobile-horizontal-scroll",
          category: "Responsive",
          severity: "high",
          title: "Page scrolls sideways on mobile",
          description: `At a phone width of 375 px the content is ${mobile.overflow}px wider than the screen, forcing visitors to scroll horizontally.`,
          evidence: mobile.culprit ? `First overflowing element: ${mobile.culprit}` : "Document is wider than the viewport.",
          recommendation: "Use responsive widths (max-width: 100%), wrap long content and test the layout on small screens.",
          screenshot: mobile.screenshot,
          pageUrl: websiteData.finalUrl,
          affectedCount: 1,
        });
      }
    } catch (err) {
      console.warn("Responsive check skipped:", err.message);
    }

    await session.close();
    session = null;

    // 7. Final de-duplication + clean transient fields.
    findings = dedupeFindings(findings).map(({ target, ...rest }) => rest);

    const count = (sev) => findings.filter((f) => f.severity === sev).length;

    scan.summary = {
      totalPages: 1,
      totalIssues: findings.length,
      imageIssues: findings
        .filter((f) => f.code === "images-missing-alt")
        .reduce((sum, f) => sum + (f.affectedCount || 1), 0),
      criticalIssues: count("critical"),
      majorIssues: count("high"),
      minorIssues: count("medium") + count("low"),
    };

    scan.linkSummary = {
      totalLinks: report.linkReport.totalLinks,
      workingLinks: report.linkReport.workingLinks,
      brokenLinks: report.linkReport.brokenLinks,
      blockedLinks: report.linkReport.blockedLinks,
    };

    scan.findings = findings.map((item) => ({
      ...item,
      pageUrl: item.pageUrl || websiteData.finalUrl,
    }));
    scan.pageScreenshot = websiteData.overviewScreenshot;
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
