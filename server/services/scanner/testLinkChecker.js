
import { analyzeLinks } from "./linkChecker.js";

const sampleLinks = [
  {
    text: "Example Domain",
    url: "https://example.com/",
  },
  {
    text: "Invalid Link",
    url: "not-a-valid-url",
  },
  {
    text: "IANA Help",
    url: "https://iana.org/help/example-domains",
  },
];

const report = analyzeLinks(sampleLinks);

console.log("\n===== DViO QA LINK ANALYSIS =====");
console.log("Total Links:", report.totalLinks);
console.log("Valid URL Formats:", report.validUrls);
console.log("Invalid URL Formats:", report.invalidUrls);
console.log("\nLink Details:");
console.log(JSON.stringify(report.results, null, 2));
