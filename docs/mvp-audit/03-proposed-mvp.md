# DViO QA - Proposed MVP

## MVP objective

DViO QA provides an authenticated, owner-scoped workflow for scanning and reporting repeatable automated checks across pages declared in `/sitemap.xml`.

The MVP is not a complete website crawler and does not cover UI QA or application functionality.

## Core workflow

1. A user registers or logs in.
2. The user adds an HTTP or HTTPS website.
3. The user starts a scan.
4. The backend validates the URL and safely opens the page.
5. The scanner discovers pages from `/sitemap.xml`, including sitemap indexes.
6. The scanner inspects every accessible sitemap page within the configured limit.
7. The scanner checks unique HTTP(S) links found on each inspected page.
7. The scanner stores a scan summary and findings.
8. The user views the result and downloadable Word report.

## MVP scan scope

### SEO and metadata

The MVP will include:

- missing page title
- title too short or too long
- duplicate or missing meta description
- meta description too short or too long
- missing or multiple H1 headings
- empty H1 headings
- heading hierarchy
- missing canonical URL
- canonical URL consistency
- missing HTML language declaration
- missing viewport metadata
- meta robots instructions

### Structured data

The MVP will include:

- JSON-LD script presence when required by product policy
- invalid JSON-LD syntax
- missing `@context`
- missing `@type`
- malformed or duplicated structured-data nodes
- a list of detected schema types

JSON-LD should be reported for a parsed page. A missing schema type should be reported only when the organization defines a required schema or a particular page type.

### Links

The MVP will include:

- unique link count
- working links
- 404 and 410 destinations
- 5xx server errors
- other HTTP errors
- unreachable destinations
- blocked or unsafe destinations
- clearly displayed not-checked link count

Links must be checked once by normalized unique URL, within configured limits.

### Images

The MVP will include:

- missing image `alt` attribute
- empty alt text on informative images
- missing or broken image resources
- duplicate image resources where useful

Purely decorative images with `alt=""` or an appropriate presentation role may be excluded from missing-alt findings.

### Security metadata

The MVP will include basic non-intrusive checks:

- HTTP or HTTPS form
- redirect presence and redirect chain
- mixed HTTP(S) resource references
- unsafe or blocked destination URLs

Advanced security testing is outside this MVP.

## Explicitly excluded MVP features

Do not include these in the MVP report:

- responsive layout testing
- mobile viewport overflow testing
- visual/UI QA
- screenshot comparison
- application or workflow testing
- login or checkout testing
- form submission testing
- JavaScript console assertion
- performance budgets
- Core Web Vitals
- accessibility testing that requires business interpretation
- multi-page crawling
- cross-page form or navigation behaviour
- role-based application testing

## Report content

The MVP report must state the scan boundary:

> Automated checks were performed on the starting page and its directly listed links. This report is not a crawl of every page on the website.

Each finding should show:

- rule code
- category
- severity
- title
- description
- affected page URL
- affected count
- evidence
- recommendation

The report should contain:

- website name and URL
- starting and final rendered URL
- scan date and reference
- scan status
- count of unique links
- count of working and broken links
- issue count by severity
- page overview screenshot
- finding screenshots where available

## MVP status model

A scan will use:

- `pending`
- `running`
- `completed`
- `failed`

The UI must show:

- a loading state while scanning
- a specific failure state
- a completed state
- a retry action
- a download action only for completed reports

## MVP dashboard

The dashboard should present:

- Overview
- Website Scanner
- QA Testing
- Reports
- Scan History
- Settings as an explicit placeholder until controls are approved

For this MVP, navigation should render only the selected screen.

## MVP data isolation

The MVP must ensure that:

- users see only their own websites
- users start scans only for their own websites
- users retrieve only their own scan history
- users retrieve only their own scan details
- users download only their own reports
- users view only screenshots belonging to their own scans

## MVP definition of done

The MVP is complete only when:

1. A user can register, log in, add a website, and scan it.
2. The report clearly describes the single-page scan boundary.
3. SEO, JSON-LD, link, and image checks run with stable findings.
4. UI QA, functionality QA, responsive QA, and performance QA are not presented as MVP coverage.
5. Failed scans show an understandable reason.
6. Another user cannot access websites, scans, reports, or screenshots.
7. The frontend build passes.
8. Automated tests cover authentication, ownership, and core scanner rules.
9. A Word report can be generated and downloaded end to end.
10. The owner can explain every check and its limitation.

## Future after MVP verification

Only after the single-page MVP is stable:

1. Add bounded internal-page discovery.
2. Enforce domain, depth, page, and duration limits.
3. Store and report a page inventory.
4. Add per-page findings and page-level trends.
5. Add evidence storage and longer report history.
6. Reassess responsive and performance checks.
7. Add application and business-process QA with explicit developer and business sign-off.
