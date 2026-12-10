# DViO QA MVP - Fixes Plan

## Implementation status

Presentation-ready implementation completed:

- Phase 1: out-of-scope responsive and performance findings removed from the active scan; single-page scope disclaimer added to UI and Word reports.
- Phase 2: scan failures now return classified API errors and the dashboard displays the actual backend reason instead of a generic terminal-message alert.
- Phase 3: canonical URL, heading-hierarchy, and broken-image checks added; existing title, meta-description, H1, missing-alt, and link checks retained.
- Phase 4: basic JSON-LD extraction and validation added for invalid JSON, missing `@context`, missing `@type`, empty blocks, and detected schema types.
- Link reports now show checked, not-checked, blocked, skipped, and working/broken totals.
- `/sitemap.xml` discovery and sitemap-index support added.
- Each sitemap page is inspected as a separate page.
- Findings are de-duplicated within their page instead of across unrelated pages.
- Word and dashboard reports include a page inventory.

Verified:

- Frontend production build passes.
- Backend modified files pass Node syntax checks.
- Former active responsive/performance finding codes are no longer produced.

Remaining before production:

- run end-to-end browser scans against controlled public test pages
- add automated ownership and scanner tests
- verify screenshots and Word report downloads
- apply initial registered-URL safety validation before Playwright opens the browser
- add bounded multi-page crawling only after the single-page MVP is stable

## Priority 1: Make the current scan truthful and understandable

1. Add clear scan stages: validating URL, opening page, inspecting page, checking links, generating report, and completed or failed.
2. Replace generic scan errors with readable backend responses.
3. Show the failed scan's reason in the dashboard.
4. Label every report as the result of the **inspected starting page** until multi-page crawling exists.
5. Keep `totalPages` accurate and set it to `1` for the current MVP.

## Priority 2: Fix ownership and authorization

1. Add a website lookup using both `_id` and authenticated owner for scan history.
2. Resolve scan details through the website owner relationship.
3. Verify ownership for report download and screenshot access.
4. Never use the browser-supplied owner or `initiatedBy` as the only ownership decision.
5. Add cross-user negative tests.

## Priority 3: Improve URL safety

1. Apply public HTTP(S) URL validation before creating a scan.
2. Use URL-safety validation before opening a browser session.
3. Revalidate browser redirects and link destinations.
4. Reject credentials, unsupported protocols, private addresses, and non-standard ports.
5. Add tests for localhost, private IP ranges, IPv6, DNS failures, redirect chains, and blocked hosts.

## Priority 4: Make error handling consistent

1. Introduce stable API error fields:

   - `success`
   - `code`
   - `message`
   - optional `details`

2. Map expected errors to user-readable text:

   - `INVALID_URL`
   - `UNSAFE_URL`
   - `PAGE_UNREACHABLE`
   - `PAGE_TIMEOUT`
   - `SSL_ERROR`
   - `HTTP_ERROR`
   - `ACCESS_DENIED_BY_TARGET`
   - `SCAN_FAILED`

3. Never expose raw database errors or secrets to the browser.
4. Log the technical error in the backend and keep the UI message concise.

## Priority 5: Stabilize scanner reports

1. Remove UI, responsive, application, and performance checks from the proposed MVP report.
2. Keep SEO, metadata, structured data, links, and image checks.
3. Define a stable rule code and severity for every rule.
4. Define title, description, evidence, affected count, recommendation, and page URL consistently.
5. Clearly report link counts:

   - total unique links
   - checked links
   - working links
   - broken links
   - blocked links
   - not checked because of the limit

6. Remove or explicitly qualify assumptions in title and meta-description length rules.

## Priority 6: Add single-page JSON-LD and SEO checks

1. Inspect JSON-LD scripts in the rendered page.
2. Detect missing JSON-LD as an informational or policy-based result only if the product decides that schema is mandatory.
3. Detect invalid JSON syntax.
4. Detect missing `@context` or `@type`.
5. Report recognized schemas and unresolved schema types.
6. Continue to treat JSON-LD schema selection as page/business context unless the organization defines a required schema.

Additional SEO checks:

1. Canonical presence and consistency
2. canonical host and protocol consistency
3. H1 presence and duplicate H1
4. H1 to H6 heading hierarchy
5. duplicate page title
6. meta robots
7. missing language declaration
8. missing HTTPS and mixed-content references

## Priority 7: Add a bounded single-page report

1. Record the starting URL and final rendered URL.
2. Record HTTP status and redirect chain summary.
3. Record total and unique link counts.
4. Record page screenshot and finding evidence.
5. Generate Word reports only after a completed scan.
6. Rebuild a missing report safely when the user downloads it.
7. Mark screenshot and report features as verified only after end-to-end tests.

## Priority 8: Add a single automated test suite

Replace manual scripts with repeatable tests under the existing package test setup.

Minimum coverage:

- registration and login
- invalid and expired JWT
- cross-user website access
- cross-user scan access
- report and screenshot access
- missing title
- title length
- missing meta description
- missing H1 and duplicate H1
- JSON-LD invalid syntax
- JSON-LD missing required base fields
- missing image alt
- broken link
- unreachable link
- blocked link
- unreachable target page
- timeout

## Priority 9: Refactor the dashboard

1. Keep [Dashboard.jsx](../../client/src/pages/Dashboard.jsx) as a layout shell.
2. Extract the website scanner, website list, scan history, report details, and overview sections.
3. Render the screen selected in `activePage`.
4. Add loading, empty, error, and retry states.
5. Preserve the existing API and database shapes until routes can be changed intentionally.

## Priority 10: Durability

Before production:

1. Move evidence to an object store or another durable file service.
2. Store the evidence location in MongoDB.
3. Add cleanup and retention rules.
4. Add structured logging and metrics.
5. Set scan concurrency and request limits.
6. Set overall browser, link, and report-generation timeouts.

## Suggested implementation sequence

1. Stabilize ownership and error handling.
2. Narrow the MVP QA rules.
3. Improve scan result presentation.
4. Add JSON-LD and stronger SEO checks.
5. Add automated tests.
6. Refactor dashboard navigation.
7. Implement bounded multi-page discovery only after the single-page MVP is verified.
