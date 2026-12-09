
import { isSafePublicUrl } from "./urlSafety.js";

const testUrls = [
  "https://example.com",
  "https://iana.org",
  "http://localhost:5000",
  "http://127.0.0.1",
  "http://192.168.1.1",
  "ftp://example.com",
];

const runTests = async () => {
  console.log("\n===== DViO QA URL SAFETY TEST =====");

  for (const url of testUrls) {
    const isSafe = await isSafePublicUrl(url);

    console.log(
      `${url} => ${isSafe ? "SAFE" : "BLOCKED"}`
    );
  }
};

runTests();
