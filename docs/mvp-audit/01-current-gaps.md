# DViO QA MVP - Current Gaps

## Review scope

This document records the gaps found in the current implementation. It is not an audit that is fully complete until the planned fixes are tested in the current repository.

## Scanner scope

## Resolution status

The current implementation now discovers `/sitemap.xml`, supports sitemap indexes on the same website host, and inspects each unique declared page up to the configured limit.

The default limit is 500 pages. Set `SITEMAP_MAX_PAGES` to change it. The report and `totalPages` must show the actual number inspected.

### Confirmed gap: only one page is inspected

The current scan flow opens one Playwright browser session and calls `page.goto()` once for the registered website URL. Link checking checks destination URLs, but the scanner does not discover or navigate to other pages.

The scan summary currently reports `totalPages: 1`, even for the `"full"` scan type. As a result, the current report must be described as a single-page automated scan, not a complete website scan.

### Missing JSON-LD and richer SEO inspection

The inspector collects title, meta description, canonical URL, language, viewport metadata, H1 headings, links, and images. It does not validate JSON-LD scripts or structured data.

The existing analyser also does not consistently cover:

- duplicate titles
- canonical URL correctness
- missing or duplicate H1 text
- heading hierarchy from H1 through H6
- Open Graph metadata
- Twitter/X metadata
- robots metadata
- JSON-LD presence and syntax

## QA scope that should be removed or deferred

The following checks have not been approved as core MVP QA and should not be presented as universally consistent website checks:

- responsive overflow and mobile layout
- page-load performance thresholds
- JavaScript console errors
- failed application resources
- form-field labels
- icon-only button labels
- application navigation and workflows
- UI visual regression
- functionality or business-rule QA
- checkout, login, permissions, or environment-specific behaviour

These areas may require developer or business-team knowledge and should be documented as future, configurable, or manual QA.

## User-facing error handling

The frontend currently replaces useful backend information with a generic alert such as “Unable to start scan. Please check the backend terminal.”

The backend saves a `failed` status and `errorMessage`, but the dashboard does not display that saved information clearly. Users therefore cannot distinguish between:

- an invalid or unsupported URL
- a URL blocked by safety validation
- an unreachable website
- a connection timeout
- an SSL/TLS failure
- an HTTP 4xx or 5xx response
- a website that denies automated browser access

## Report accuracy

The report includes a page overview screenshot and finding-specific screenshots, but it labels checks as website QA without clearly limiting the scope to the inspected page.

The report also combines automated evidence with findings that are not consistently evidence-backed. Severity and recommendation text should be reviewed as stable rule definitions before they are used in reports.

## Link checking limitations

Link analysis:

- normalizes and de-duplicates links
- checks at most 80 unique HTTP(S) links
- runs up to six concurrent checks
- applies private-network and protocol safety checks

Links beyond the limit are reported as not checked. The report does not yet clearly distinguish:

- checked links
- unique links found
- links skipped because they use a non-HTTP protocol
- links blocked by safety validation
- links excluded by the 80-link limit

The current totals can therefore be interpreted more broadly than the implementation supports.

## Security and ownership

Authentication middleware protects all website and scan routes.

The following ownership checks require review and strengthening:

- website scan history should verify website ownership directly
- scan detail should verify ownership through the website, not only `initiatedBy`
- report download should verify the scan belongs to a website owned by the current user
- screenshot access should verify both scan ownership and the screenshot's scan association

URL safety also needs to be applied before Playwright opens the registered website. DNS rebinding and redirects remain areas requiring a stronger production safety design.

## Concurrency and reliability

Missing MVP safeguards include:

- an overall scan timeout
- explicit maximum scan duration
- one scan per website concurrency control
- global maximum concurrent scan control
- retry and cancellation handling
- persistent progress information
- structured backend error logging
- cleanup of abandoned Playwright sessions

## Frontend structure

The frontend build passes, but [Dashboard.jsx](../../client/src/pages/Dashboard.jsx) combines many responsibilities:

- website registration
- scan triggering
- scan history loading
- report loading and filtering
- report download
- statistics
- page markup for multiple dashboard areas

The sidebar updates `activePage`, but the dashboard does not yet render a single selected screen. This makes it difficult to build distinct Overview, Scanner, QA Testing, Reports, and History areas reliably.

## Coding and test gaps

- Frontend lint passes with unused-variable warnings.
- The frontend production build passes.
- The backend has no working automated test script.
- Most server checks under `services/scanner` are manual scripts rather than repeatable test suites.
- No automated tests cover authentication, ownership, scan lifecycle, or core scanner rules.
- Backend request validation is not centralized.
- No API contract test is available to prevent response-shape regressions.

## JWT and account state

The browser stores JWT state only in React memory. Refreshing the page logs the user out.

Role values exist in the user model, but role-based authorization is not a confirmed product feature.

## File and report persistence

Screenshots and Word reports are stored in local `uploads/scans/<scanId>` directories. This is not a production-ready evidence store because it is not durable across deployments or horizontally scaled servers.

## Documentation limitations

The existing guide is based partly on development history and user testing. The implementation must continue to be inspected before planned features are reported as complete.
