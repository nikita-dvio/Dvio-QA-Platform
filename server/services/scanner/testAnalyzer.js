
import { inspectWebsite } from "./websiteInspector.js";
import { analyzeWebsite } from "./qaAnalyzer.js";

const runTest = async () => {
  try {
    const websiteData = await inspectWebsite("https://example.com");

    if (!websiteData.success) {
      console.log("Inspection failed:", websiteData.error);
      return;
    }

    const report = await analyzeWebsite(websiteData);

    console.log("\n===== DViO QA ANALYSIS =====");
    console.log("Website:", websiteData.finalUrl);
    console.log("Total Issues:", report.totalIssues);
    console.log("\nFindings:");

    console.log(JSON.stringify(report.findings, null, 2));
    console.log("\nLink Analysis:");
console.log(JSON.stringify(report.linkReport, null, 2));
  } catch (error) {
    console.error("Analysis failed:", error.message);
  }
};

runTest();
