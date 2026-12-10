# DViO QA --- Project Context & Development Guide

> **Purpose:** This document gives an AI coding assistant or developer a
> shared understanding of the DViO QA project, its architecture,
> development approach, current status, and next steps.
>
> **Accuracy note:** This guide reflects the development history and
> user testing reported so far. It is not a fresh audit of the latest
> local repository. Always inspect the current code before making
> changes, and do not treat planned or unverified features as complete.

## 1. Project overview

**Project name:** DViO QA\
**Description:** Website Intelligence & Quality Assurance Platform\
**Organization context:** QA-focused project for DViO Digital.

DViO QA is intended to help a QA team register websites, run automated
website checks, review detected issues, and track scan results from a
central dashboard.

The project is being developed incrementally as an MVP (Minimum Viable
Product): first deliver the essential working workflow, then expand
scanning, evidence, reporting, usability, reliability, and security.

### Core workflow

1.  A user creates an account and signs in.
2.  The user adds a website.
3.  The user starts a scan for that website.
4.  The backend runs automated checks.
5.  The scanner saves a summary and findings.
6.  The dashboard displays results and scan history.
7.  The user opens a report for a selected scan.

**Product boundary:** This is a QA and website-inspection tool. Scanning
should be read-only and performed only on websites the user is
authorized to test.

## 2. Problem statement and goals

Website QA can involve repeatedly checking pages for common quality
issues and manually recording findings. This can take time and make
results harder to compare.

DViO QA aims to centralize the workflow for: - registering websites for
QA; - running repeatable automated checks; - identifying common SEO,
accessibility, and link issues; - organizing findings by category and
severity; - reviewing current and previous scan results.

### MVP goals

-   User registration and login.
-   Add and list websites for the authenticated user.
-   Run an automated scan on a selected website.
-   Detect an initial set of website issues.
-   Save scan results in MongoDB.
-   Display scan summaries, findings, and scan history.
-   Open a detailed report for a selected scan.

## 3. Technology stack

  -----------------------------------------------------------------------
  Layer                   Technology              Responsibility
  ----------------------- ----------------------- -----------------------
  Frontend                React                   User interface

  Frontend tooling        Vite                    Development server and
                                                  build tooling

  Backend                 Node.js + Express       REST API and
                                                  application logic

  Database                MongoDB Atlas           Persistent application
                                                  data

  Database access         Mongoose                MongoDB schemas and
                                                  queries

  Authentication          JWT                     Authenticated API
                                                  requests

  Password security       bcrypt                  Password hashing and
                                                  verification

  Browser automation      Playwright              Loading and inspecting
                                                  web pages

  Configuration           `.env` files            Database URI, JWT
                                                  secret, API
                                                  configuration
  -----------------------------------------------------------------------

Check the current `package.json` files for exact installed versions.

## 4. Architecture

``` text
Browser
  |
  v
React + Vite frontend (client)
  |
  | HTTP requests to /api
  | Authorization: Bearer <JWT>
  v
Express backend (server)
  |
  +--> Authentication middleware
  +--> Routes
         |
         v
      Controllers
         |
         +--> Mongoose models / MongoDB
         |
         +--> Scanner services
                +--> Playwright page inspection
                +--> QA analysis
                +--> Link checking and URL safety
  |
  v
MongoDB Atlas
  +--> Users
  +--> Websites
  +--> Scans
```

### Request lifecycle

1.  A React page calls a function in the frontend API service.
2.  The request goes to the Express API.
3.  Protected routes pass through authentication middleware.
4.  Middleware verifies the JWT and identifies the user.
5.  The controller validates the request and applies ownership checks.
6.  The controller calls a model or scanner service.
7.  Results are saved or retrieved from MongoDB.
8.  The API returns a response and React updates the screen.

**Security rule:** Never trust a user ID supplied by the browser for
ownership decisions. Use the authenticated identity established by
backend middleware. Verify ownership for every website, scan, report,
screenshot, and download operation.

## 5. Repository structure

The project has a React frontend in `client` and an Express backend in
`server`.

``` text
Dvio QA/
|
+-- client/
|   +-- src/
|   |   +-- Components/
|   |   |   +-- Header.jsx
|   |   |   +-- Sidebar.jsx
|   |   |   +-- StatCard.jsx
|   |   +-- layouts/
|   |   |   +-- DashboardLayout.jsx
|   |   +-- pages/
|   |   |   +-- Login.jsx
|   |   |   +-- Register.jsx
|   |   |   +-- Dashboard.jsx
|   |   +-- services/
|   |   |   +-- api.js
|   |   +-- App.jsx
|   |   +-- main.jsx
|   |   +-- CSS files
|   +-- .env.local
|   +-- package.json
|
+-- server/
|   +-- config/
|   |   +-- db.js
|   +-- controllers/
|   |   +-- authController.js
|   |   +-- websiteController.js
|   |   +-- scanController.js
|   +-- middleware/
|   |   +-- authMiddleware.js
|   +-- models/
|   |   +-- User.js
|   |   +-- Website.js
|   |   +-- Scan.js
|   +-- routes/
|   |   +-- authRoutes.js
|   |   +-- websiteRoutes.js
|   |   +-- scanRoutes.js
|   +-- services/
|   |   +-- scanService.js
|   |   +-- scanner/
|   |       +-- websiteInspector.js
|   |       +-- qaAnalyzer.js
|   |       +-- linkChecker.js
|   |       +-- safeHttpChecker.js
|   |       +-- urlSafety.js
|   |       +-- browserTest.js
|   +-- .env
|   +-- package.json
|   +-- server.js
```

This is a structural guide based on the project files discussed so far.
Inspect the current repository before assuming every file still exists
or has the same implementation.

### Folder meanings

-   `client/src`: frontend source code --- React pages, components,
    layouts, and API calls.
-   `client/src/assets` (if present): images, icons, fonts, and other
    frontend resources.
-   `server/controllers`: request-handling logic.
-   `server/routes`: API endpoint definitions.
-   `server/models`: MongoDB document schemas.
-   `server/middleware`: shared request processing such as
    authentication.
-   `server/services`: business logic and scanner implementation.
-   `.env` files: private configuration. Never commit or share secrets.

## 6. Backend API overview

These endpoints are part of the API design/implementation discussed so
far. Confirm current route definitions and response shapes before
relying on them.

  Method   Endpoint                          Purpose
  -------- --------------------------------- ------------------------------------
  POST     `/api/auth/register`              Create a user account
  POST     `/api/auth/login`                 Authenticate a user
  GET      `/api/auth/me`                    Get the current authenticated user
  GET      `/api/health`                     Backend health check
  POST     `/api/websites`                   Add a website
  GET      `/api/websites`                   List the current user's websites
  POST     `/api/scans/:websiteId`           Start a scan for a website
  GET      `/api/scans/website/:websiteId`   Retrieve scans for a website
  GET      `/api/scans/details/:scanId`      Retrieve scan details/report

Protected endpoints should require a valid bearer token. Do not assume
an endpoint is protected merely because another route in the same
feature is protected; inspect the router and controller.

## 7. Data model overview

### User

The user model supports account information and authentication. The
implementation discussed includes name, normalized email, password hash,
active/inactive state, and role values such as `admin` and `member`.

Passwords must be hashed using bcrypt and never stored or returned as
plain text. Login should compare the submitted password against the
stored hash.

### Website

The website model includes name, URL, owner reference to a user,
optional description, active/paused status, last-scanned timestamp, and
timestamps.

A uniqueness rule on owner plus URL allows different users to register
the same public website while preventing the same user from adding the
same normalized URL more than once.

### Scan

The scan model includes website reference, initiating user, status, scan
type, summary totals, link summary, findings, optional screenshot
path/reference, and timestamps.

Statuses discussed include `pending`, `running`, `completed`, and
`failed`. A finding can include category, severity, title, description,
URL, and evidence. Inspect the current schema before adding or renaming
fields.

## 8. Authentication and user data isolation

### Authentication flow

1.  Registration validates required fields.
2.  Email is normalized (trimmed and lowercased).
3.  Password length is validated.
4.  Password is hashed by the user model or registration flow.
5.  Login finds the user by normalized email and verifies the password.
6.  Backend issues a JWT.
7.  Frontend uses the token through its API service.
8.  Protected API calls send `Authorization: Bearer <token>`.
9.  Backend middleware verifies the token and attaches the authenticated
    user to the request.

The token expiry has been configured through `JWT_EXPIRES_IN`, with a
one-day default discussed.

### User data isolation

Website records are associated with the authenticated user's database
ID. The website listing query discussed filters by authenticated owner.
A newly registered user should therefore see an empty website list until
adding their own website.

Scans also store the user who initiated them. **Follow-up audit
required:** verify that every scan history, scan detail, report,
screenshot, and download endpoint checks that the requested scan belongs
to a website owned by the authenticated user. Storing `initiatedBy`
alone does not enforce access control.

Roles exist in the user model, but complete role-based authorization has
not been confirmed. Do not assume admin/member permissions are fully
implemented.

## 9. Scanner design and current checks

The scanner uses Playwright to load and inspect pages declared in the
website's `/sitemap.xml` file. It supports sitemap indexes and keeps the
scanned page list bounded by `SITEMAP_MAX_PAGES` (500 by default). It does
not perform general crawling outside sitemap declarations.

### Inspection data collected

-   page title;
-   meta description;
-   H1 headings;
-   links;
-   images and their `alt` attributes.

### QA checks in the proposed MVP

  -----------------------------------------------------------------------
  Area                                Checks
  ----------------------------------- -----------------------------------
  SEO / page structure                Missing title, missing meta
                                      description, missing H1, multiple
                                      H1 headings

  Accessibility                       Missing or empty image `alt` text

  Metadata                            Canonical URL, HTML language,
                                      viewport metadata, and robots
                                      metadata

  Structured data                     JSON-LD presence, syntax,
                                      `@context`, `@type`, and basic
                                      schema structure

  Links / availability                Broken links returning 404 or 410;
                                      server errors in the 5xx range
  -----------------------------------------------------------------------

Verify exact status handling, timeouts, redirects, and edge cases in the
current scanner code and test against controlled pages.

The MVP is intentionally limited to repeatable checks that do not require
developer or business-team application knowledge. Responsive layout,
mobile overflow, performance budgets, JavaScript console assertions,
application workflows, form submissions, UI visual checks, and business
rules are deferred. The current implementation must not describe these
areas as completed MVP QA coverage.

Detailed current gaps are documented in
[docs/mvp-audit/01-current-gaps.md](./mvp-audit/01-current-gaps.md),
the implementation plan is in
[docs/mvp-audit/02-fixes-plan.md](./mvp-audit/02-fixes-plan.md),
and the proposed MVP scope is in
[docs/mvp-audit/03-proposed-mvp.md](./mvp-audit/03-proposed-mvp.md).

### Scan lifecycle

1.  Verify the user owns the website.
2.  Create a scan record.
3.  Mark the scan as running.
4.  Inspect the page using Playwright.
5.  Analyze collected data and create findings.
6.  Save summary and findings.
7.  Mark the scan completed, or failed if an error occurs.
8.  Update the website's last-scanned timestamp.

### Safe scanning

The scanner includes URL-safety and safe HTTP checking modules. These
are useful foundations, but the existing safeguards have not been
established as production-grade. Before public deployment, review
protections against SSRF, private/internal IP access, DNS rebinding,
redirect abuse, unsafe protocols, excessive page sizes, long-running
requests, and resource exhaustion.

Only scan websites for which the user has permission.

## 10. Frontend screens and workflow

Dashboard areas discussed:

-   **Overview:** summary statistics and recent activity.
-   **Website Scanner:** add a website, view registered websites, and
    start a scan.
-   **QA Testing:** QA category cards and recent findings/severity.
-   **Reports:** detailed report for a selected scan.
-   **Scan History:** previous scans and navigation to a report.
-   **Settings:** placeholder or incomplete area.

Login and registration screens are also part of the application.

A previous issue was that multiple dashboard sections were rendered
unconditionally while sidebar navigation only changed an active-page
value. Verify `Dashboard.jsx`, `Sidebar.jsx`, and `DashboardLayout.jsx`
to ensure only the selected section is rendered and navigation works.

## 11. Development status

The status below reflects the development history and user testing
reported during the project conversation. It is not a fresh automated
test of the current local repository.

  -----------------------------------------------------------------------
  Feature                 Status                  Notes
  ----------------------- ----------------------- -----------------------
  React + Vite frontend   Developed               Frontend development
                                                  server has been used.

  Express backend         Developed               Backend runs on port
                                                  5000 in the discussed
                                                  setup.

  MongoDB Atlas           Working in reported     Database name
  connection              setup                   discussed: `dvio_qa`.

  User registration       Implemented and         User reported
                          user-tested             successful account
                                                  creation.

  User login              Implemented and         User reported
                          user-tested             successful login and
                                                  dashboard access.

  JWT authentication      Implemented             Review protection on
                                                  every endpoint.

  Password hashing        Implemented             bcrypt-based flow
                                                  discussed.

  Add website             Implemented             Website associated with
                                                  authenticated owner.

  List user's websites    Implemented             Owner filtering
                                                  discussed and
                                                  inspected.

  Automated website scan  Implemented, scope       Playwright-based
                          limited                 scanner flow exists,
                                                  but it currently
                                                  inspects only the
                                                  starting page.

  SEO checks              Implemented             Title, meta
                                                  description, and H1
                                                  checks discussed.

  Image alt checks        Implemented             Missing/empty alt
                                                  checks discussed.

  Broken-link checks      Implemented             404/410 and 5xx
                                                  findings discussed.

  Scan summary and        Implemented             Stored in MongoDB scan
  findings                                        records.

  Dashboard overview      Implemented             Basic summary and
                                                  activity view.

  QA Testing screen       Implemented             Findings and severity
                                                  display.

  Scan history            Implemented             Recent scan list and
                                                  report navigation
                                                  discussed.

  Detailed report screen  Implemented             Selected scan report
                                                  view discussed.

  JSON-LD / schema QA     Not implemented        No JSON-LD extraction
                                                  or validation rules
                                                  exist yet.

  Bounded single-page      Implemented in         The current report
  reporting               implementation          must clearly state
                                                  scope and result
                                                  limits.

  Settings                Incomplete              Placeholder.

  Multi-page discovery /  Planned                 Current scanner
  full-site crawl                                 described as primarily
                                                  single-page.

  Issue-specific          Unverified              A code/ZIP iteration
  screenshots                                     was prepared, but
                                                  screenshot creation was
                                                  not verified
                                                  end-to-end.

  Downloadable Word       Unverified              A code/ZIP iteration
  reports                                         was prepared, but
                                                  report
                                                  generation/download was
                                                  not verified
                                                  end-to-end.

  Responsive QA           Planned / not confirmed Needs implementation
                                                  and test coverage.

  UI / functionality QA   Explicitly deferred    Requires developer,
                                                  for the MVP             business, or
                                                                          product context.

  Performance testing     Planned / not confirmed Needs implementation
                                                  and test coverage.

  Full role-based         Not confirmed           Roles exist, but
  permissions                                     authorization rules
                                                  need review.

  Production security     Incomplete              Requires a dedicated
  hardening                                       security pass.
  -----------------------------------------------------------------------

### Local development environment discussed

-   Frontend: `http://localhost:5173/`
-   Backend: `http://localhost:5000/`
-   API base URL in `client/.env.local`:
    `VITE_API_URL=http://localhost:5000/api`
-   Backend configuration: `server/.env`

Typical PowerShell commands (adjust the path to the actual project
folder):

``` powershell
# Terminal 1 — backend
cd "D:\DViO-QA-issue-screenshots-word-report\Dvio QA\server"
npm install
npm run dev
```

``` powershell
# Terminal 2 — frontend
cd "D:\DViO-QA-issue-screenshots-word-report\Dvio QA\client"
npm install
npm run dev
```

The backend scripts discussed are `dev` (nodemon) and `start` (node).
Check current package files.

**Secrets:** `server/.env` contains private database credentials and
secrets. Never commit it, include it in a public ZIP, or paste its
contents into an AI chat. Use a `.env.example` with placeholder values.

## 12. Future development plan

Develop in small, testable phases. Complete and verify one phase before
starting the next.

### Phase 1 --- Stabilize the existing MVP

-   Run frontend and backend from a clean install.
-   Verify registration, login, logout, and token expiry.
-   Verify protected routes reject missing/invalid tokens.
-   Verify one user cannot view or modify another user's websites or
    scans.
-   Verify add website, scan, findings, history, and report flows.
-   Fix dashboard navigation and empty/loading/error states.
-   Add useful backend and frontend error messages.
-   Add automated tests for the core workflow.
-   Remove UI, functionality, responsive, performance, and application
    workflow checks from the MVP report until those areas receive
    explicit product, developer, or business sign-off.
-   Add clear JSON-LD, canonical URL, heading hierarchy, image, and link
    rule definitions.

**Completion criteria:** A new user can register, sign in, add a
website, run a single-page scan, receive understandable results, and
view only their own results.

### Phase 2 --- Multi-page website discovery and inventory

-   Do not begin this phase until the single-page MVP is tested.
-   Start from the registered website's base URL.
-   Discover internal pages safely and within configured limits.
-   Normalize URLs and avoid duplicate pages.
-   Keep crawling within the allowed domain/scope unless explicitly
    configured otherwise.
-   Set maximum pages, crawl depth, concurrency, and total scan
    duration.
-   Store a page inventory for each scan.
-   Show discovered page count and scan progress.

**Completion criteria:** A scan produces a bounded, repeatable inventory
of in-scope pages and shows which pages were inspected.

### Phase 3 --- Issue-specific evidence and screenshots

-   Decide which finding types need visual evidence.
-   Capture screenshots for the page or element associated with a
    finding where possible.
-   Use clear filenames and associate each screenshot with its scan and
    finding.
-   Store screenshot metadata and a controlled file reference.
-   Display evidence beside the matching finding.
-   Enforce ownership checks on screenshot viewing and downloading.
-   Handle cases where screenshots cannot be captured.

**Completion criteria:** A finding displays its own relevant screenshot,
and users cannot access another user's evidence.

### Phase 4 --- Downloadable Word reports

-   Build a server-side report-generation service.
-   Include scan metadata, website details, summary counts, and
    findings.
-   Include severity, category, description, affected URL, and available
    screenshot evidence.
-   Match screenshots to the correct finding.
-   Provide a protected download endpoint.
-   Add a download action in the report screen.
-   Test reports with no findings, many findings, and missing screenshot
    evidence.

**Completion criteria:** A user can download a readable `.docx` report
for a selected scan, with evidence correctly matched to findings.

### Phase 5 --- Expand QA coverage

Potential additions after the core workflow is stable: -
responsive/layout checks at selected viewport sizes; - performance
metrics and page-load diagnostics; - additional accessibility checks; -
richer SEO checks; - console errors and failed network requests; -
broken image/resource checks; - forms and selected interactive behavior
using safe test inputs.

UI QA, application functionality, business-rule testing, and
workflow-specific testing remain excluded until a developer or business
team defines the expected behavior and test data.

Document each check's detection rule, severity, false-positive
limitations, and evidence.

### Phase 6 --- Dashboard and reporting improvements

-   Show scan progress and status more clearly.
-   Add filters by website, date, category, and severity.
-   Add trend comparisons between scans.
-   Improve empty, loading, and error states.
-   Improve report readability and navigation.
-   Implement Settings after its intended controls are defined.

### Phase 7 --- Security, reliability, and release readiness

-   Harden URL validation and SSRF protections.
-   Add request, page, and scan timeouts.
-   Limit scan concurrency and resource usage.
-   Validate and sanitize user-controlled input.
-   Enforce authorization on every read/write/download route.
-   Add structured logging and operational error handling.
-   Add automated unit and integration tests.
-   Review dependency and secret management.
-   Test deployment configuration and backups.
-   Document limitations and acceptable use.

## 13. Recommended priority order

1.  Stabilize and test the single-page MVP.
2.  Audit user and scan data isolation.
3.  Replace generic scan errors with clear, classified errors.
4.  Narrow the report to SEO, metadata, JSON-LD, links, and images.
5.  Complete and verify issue-specific screenshots.
6.  Complete and verify Word report generation/download.
7.  Refactor dashboard navigation and states.
8.  Add automated tests for ownership and scanner rules.
9.  Implement bounded multi-page discovery and page inventory.
10. Expand QA only with explicit scope and limitations.
11. Complete security and deployment hardening.

Avoid starting several large features at once. Make small changes and
verify the application after each meaningful change.

## 14. Instructions for an AI coding assistant

### Understand the current code first

1.  Inspect the current repository and relevant files before proposing
    edits.
2.  Read `package.json` files to understand scripts and dependencies.
3.  Trace the flow: React page → API service → Express route →
    controller → model/service.
4.  Check the current schema and API response shape before changing
    them.
5.  Do not assume an earlier ZIP, plan, or this guide matches the latest
    local code.

### Make safe, incremental changes

-   Explain the purpose of a change before making it.
-   Prefer small, focused edits over replacing entire files.
-   Preserve existing working functionality.
-   Reuse existing components, API helpers, models, and conventions.
-   Do not add a library unless needed; explain why.
-   Do not rename API routes or database fields without checking all
    usages.
-   After changes, provide exact file paths and commands.
-   Include a simple manual test checklist.
-   Diagnose test failures instead of hiding them.

### Security and data rules

-   Never expose `.env` values, JWT secrets, database credentials, or
    passwords.
-   Never store plain-text passwords.
-   Never trust frontend-supplied ownership IDs.
-   Enforce authorization on every scan, finding, report, and screenshot
    operation.
-   Treat website content and URLs as untrusted input.
-   Do not weaken URL-safety protections to make a scan pass.
-   Do not scan websites without authorization.

### Code organization

-   Routes define endpoints.
-   Controllers coordinate requests and responses.
-   Services perform business logic.
-   Models define database structures.
-   Keep scanner checks modular so new checks can be added
    independently.
-   Document each QA rule and its limitations.
-   Add tests for bug fixes and new scanner behavior.
-   Clearly label features as implemented, tested, planned, or
    unverified.

### Communication style

The project owner is learning full-stack development. Explain concepts
in straightforward language and step by step. When asking for code
changes: - state the exact file path; - say whether to add, replace, or
edit a section; - provide copyable code; - give the command to run; -
explain what successful behavior should look like.

Avoid overwhelming the project owner with a large rewrite when a smaller
step is possible.

## 15. Known limitations and items to verify

Before treating the project as complete or production-ready, verify:

-   dashboard sections render only when selected;
-   every scan endpoint enforces website ownership;
-   scan detail, report, screenshot, and download routes enforce
    authorization;
-   failed scans display their actual reason in a user-friendly form;
-   scan reports clearly state that they inspect a starting page and
    not every page on a website;
-   JSON-LD presence and syntax checks have a stable, documented rule;
-   canonical URLs and heading hierarchy are evaluated consistently;
-   link totals distinguish unique links, checked links, blocked links,
    broken links, and not-checked links;
-   UI QA, functionality QA, responsive QA, and performance QA are not
    accidentally presented as complete MVP coverage;
-   screenshot capture works for real findings and evidence is persisted
    correctly;
-   Word report generation and download work end-to-end;
-   whether the current scanner inspects one page or multiple pages;
-   URL safety protections cover redirects, DNS resolution, private IP
    ranges, and SSRF cases;
-   scan timeouts and concurrency limits are enforced;
-   automated tests cover the core user journey;
-   roles have actual authorization behavior or are only stored as user
    data.

Do not describe a feature as complete until it has been tested in the
current codebase.

## 16. Definition of done

A feature is complete only when: 1. The implementation exists in the
current repository. 2. Frontend and backend work together as intended.
3. Success, failure, loading, and empty states are handled where
relevant. 4. Authorization and data isolation are verified where
applicable. 5. The feature has been manually or automatically tested. 6.
The project owner can run and explain the feature. 7. Documentation is
updated when behavior or setup changes.

## 17. Short context prompt for AI tools

DViO QA is a React + Vite frontend and Node.js + Express backend
application using MongoDB Atlas, Mongoose, JWT authentication, bcrypt
password hashing, and Playwright browser automation. It is a QA-only
website intelligence platform. Its core workflow is user
registration/login → add website → run automated scan → save findings →
view dashboard, scan history, and report.

The proposed MVP includes authentication and owner-scoped website
registration/listing, Playwright-based sitemap-page inspection,
repeatable SEO checks, canonical and heading checks, JSON-LD validation,
image checks, and broken-link/server-error checks, MongoDB scan storage,
and dashboard/report/history views. The current implementation is
primarily single-page and must not be described as a complete website
crawl. Settings is incomplete. UI QA, functionality QA, responsive QA,
performance QA, application behavior, and business-rule QA are explicitly
out of the proposed MVP unless the developer or business team defines
their expected behavior. Multi-page discovery, screenshot persistence,
and downloadable Word reports must be treated as unverified until tested
end-to-end.

When modifying the project, inspect the latest repository first,
preserve working behavior, enforce ownership checks on every protected
resource, never expose secrets, make small incremental changes, and
explain each step in beginner-friendly language.
