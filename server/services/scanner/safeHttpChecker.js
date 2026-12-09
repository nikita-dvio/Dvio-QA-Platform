
import { isSafePublicUrl } from "./urlSafety.js";

const MAX_REDIRECTS = 5;

export const checkHttpStatus = async (targetUrl) => {
  let currentUrl = targetUrl;
  let redirectCount = 0;

  try {
    while (true) {
      // Validate every destination before requesting it.
      const isSafe = await isSafePublicUrl(currentUrl);

      if (!isSafe) {
        return {
          success: false,
          statusCode: null,
          status: "blocked",
          error: "URL failed the safety check.",
        };
      }

      const response = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
        headers: {
          "User-Agent": "DViO-QA-Link-Checker/1.0",
        },
      });

      const redirectStatuses = [301, 302, 303, 307, 308];

      if (redirectStatuses.includes(response.status)) {
        const location = response.headers.get("location");

        if (!location) {
          return {
            success: false,
            statusCode: response.status,
            status: "invalid_redirect",
            error: "Redirect destination is missing.",
          };
        }

        if (redirectCount >= MAX_REDIRECTS) {
          return {
            success: false,
            statusCode: response.status,
            status: "too_many_redirects",
            error: "Maximum redirect limit reached.",
          };
        }

        currentUrl = new URL(location, currentUrl).toString();
        redirectCount++;

        continue;
      }

      const status =
  response.status === 404 || response.status === 410
    ? "broken_link"
    : response.status >= 500
      ? "server_error"
      : response.ok
        ? "working"
        : "http_error";

return {
  success: response.ok,
  statusCode: response.status,
  status,
  finalUrl: currentUrl,
  redirectsFollowed: redirectCount,
  error: response.ok ? null : `HTTP ${response.status}`,
};
    }
  } catch (error) {
    return {
      success: false,
      statusCode: null,
      status: "request_failed",
      error:
        error.name === "TimeoutError"
          ? "Request timed out."
          : error.message,
    };
  }
};
