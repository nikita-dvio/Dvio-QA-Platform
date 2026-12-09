
import { checkHttpStatus } from "./safeHttpChecker.js";

const testUrls = [
  "https://example.com",
  "https://iana.org",
  "http://localhost:5000",
  "https://example.com/non-existent-dvio-qa-page",
];

const runTests = async () => {
  console.log("\n===== DViO QA HTTP CHECKER TEST =====");

  for (const url of testUrls) {
    console.log(`\nChecking: ${url}`);

    const result = await checkHttpStatus(url);

    console.log(JSON.stringify(result, null, 2));
  }
};

runTests();
