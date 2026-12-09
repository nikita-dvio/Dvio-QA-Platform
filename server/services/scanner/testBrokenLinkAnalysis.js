
import { analyzeWebsite } from "./qaAnalyzer.js";

const testWebsiteData = {
  title: "DViO QA Test Website",
  metaDescription: "Test website description",
  headings: ["DViO QA"],
  images: [],
  links: [
    {
      text: "Broken Test Page",
      url: "https://example.com/non-existent-dvio-qa-page",
    },
  ],
};

const runTest = async () => {
  const report = await analyzeWebsite(testWebsiteData);

  console.log("\n===== BROKEN LINK ANALYSIS TEST =====");
  console.log("Total Issues:", report.totalIssues);
  console.log("\nFindings:");
  console.log(JSON.stringify(report.findings, null, 2));
  console.log("\nLink Report:");
  console.log(JSON.stringify(report.linkReport, null, 2));
};

runTest();
