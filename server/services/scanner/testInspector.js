
import { inspectWebsite } from "./websiteInspector.js";

const runTest = async () => {
  const result = await inspectWebsite("https://example.com");

  console.log(
    JSON.stringify(result, null, 2)
  );
};

runTest();
