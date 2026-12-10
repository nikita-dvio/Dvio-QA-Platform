
import { useState, useEffect } from "react";
import {
  Globe,
  Link2,
  Image,
  AlertTriangle,
  ArrowUpRight,
  ArrowRight,
  Download,
  Plus,
  LockKeyhole,
} from "lucide-react";

import Sidebar from "../Components/Sidebar";
import Header from "../Components/Header";
import StatCard from "../Components/StatCard";
import AuthImage from "../Components/AuthImage";

import {
  getWebsites,
  createWebsite,
  getScanHistory,
  getScanDetails,
  startScan,
  downloadScanReport,
} from "../services/api";

function websiteNameForScan(scan, websites) {
  const website = websites.find(
    (item) => item._id === scan.website
  );

  return website?.name || "Unknown website";
}

function Dashboard({ user, onLogout }) {
  const [activePage, setActivePage] = useState("Overview");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [scanningWebsiteId, setScanningWebsiteId] = useState(null);

  const [websites, setWebsites] = useState([]);
  const [scans, setScans] = useState([]);
  const [selectedScan, setSelectedScan] = useState(null);
const [loadingReport, setLoadingReport] = useState(false);
const [reportError, setReportError] = useState("");
const [downloadingId, setDownloadingId] = useState(null);
const severityCounts = {
  critical: selectedScan?.findings?.filter(
    (finding) => finding.severity === "critical"
  ).length || 0,

  high: selectedScan?.findings?.filter(
    (finding) => finding.severity === "high"
  ).length || 0,

  medium: selectedScan?.findings?.filter(
    (finding) => finding.severity === "medium"
  ).length || 0,

  low: selectedScan?.findings?.filter(
    (finding) => finding.severity === "low"
  ).length || 0,
};

const totalScans = scans.length;

const latestScans = websites
  .map((website) =>
    scans.find((scan) => scan.website === website._id)
  )
  .filter(Boolean);

const currentTotalIssues = latestScans.reduce(
  (total, scan) => total + (scan.summary?.totalIssues || 0),
  0
);

const currentCriticalIssues = latestScans.reduce(
  (total, scan) => total + (scan.summary?.criticalIssues || 0),
  0
);

const totalIssues = scans.reduce(
  (total, scan) => total + (scan.summary?.totalIssues || 0),
  0
);


const totalBrokenLinks = scans.reduce(
  (total, scan) =>
    total +
    (scan.findings?.filter(
      (finding) => finding.category === "Links"
    ).length || 0),
  0
);

const currentBrokenLinks = latestScans.reduce(
  (total, scan) =>
    total + (scan.linkSummary?.brokenLinks || 0),
  0
);

const currentImageIssues = latestScans.reduce(
  (total, scan) =>
    total + (scan.summary?.imageIssues || 0),
  0
);

const totalImageIssues = scans.reduce(
  (total, scan) =>
    total +
    (scan.findings?.reduce(
      (count, finding) =>
        count +
        (finding.category === "Accessibility" &&
        finding.title.toLowerCase().includes("image")
          ? finding.affectedCount || 1
          : 0),
      0
    ) || 0),
  0
);

const totalCritical = scans.reduce(
  (total, scan) => total + (scan.summary?.criticalIssues || 0),
  0
);

const totalWebsites = websites.length;

const [loadingScans, setLoadingScans] = useState(false);
const [scanError, setScanError] = useState("");
  const [loadingWebsites, setLoadingWebsites] = useState(true);
  const [savingWebsite, setSavingWebsite] = useState(false);
  const [websiteError, setWebsiteError] = useState("");
  const [websiteSuccess, setWebsiteSuccess] = useState("");

  // Fetch websites belonging to the logged-in user
  useEffect(() => {
    const loadWebsites = async () => {
      try {
        setLoadingWebsites(true);
        setWebsiteError("");

        const data = await getWebsites();
        setWebsites(data.websites || []);
      } catch (error) {
        setWebsiteError(
          error.response?.data?.message ||
          "Unable to load your websites."
        );
      } finally {
        setLoadingWebsites(false);
      }
    };

    loadWebsites();
  }, []);

  // NEW: Fetch scan history
useEffect(() => {
  const loadScanHistory = async () => {
    if (websites.length === 0) {
      setScans([]);
      return;
    }

    try {
      setLoadingScans(true);
      setScanError("");

      const historyResults = await Promise.all(
        websites.map((website) => getScanHistory(website._id))
      );

      const allScans = historyResults.flatMap(
        (result) =>
          (result.scans || []).map((scan) => ({
            ...scan,
            websiteName: websiteNameForScan(scan, websites),
          }))
      );

      allScans.sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      );

      setScans(allScans);
    } catch (error) {
      setScanError(
        error.response?.data?.message ||
        "Unable to load scan history."
      );
    } finally {
      setLoadingScans(false);
    }
  };

  loadScanHistory();
}, [websites]);

  // Register a new website
  async function handleScan(e) {
    e.preventDefault();

    if (!websiteUrl.trim()) return;

    try {
      setSavingWebsite(true);
      setWebsiteError("");
      setWebsiteSuccess("");

      const parsedUrl = new URL(websiteUrl.trim());

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        throw new Error("Please enter a valid HTTP or HTTPS URL.");
      }

      const hostname = parsedUrl.hostname.replace(/^www\./, "");

      const result = await createWebsite({
        name: hostname,
        url: parsedUrl.toString(),
        description: "",
      });

      setWebsites((previous) => [
        result.website,
        ...previous,
      ]);

      setWebsiteUrl("");
      setWebsiteSuccess("Website added successfully.");
    } catch (error) {
      setWebsiteError(
        error.response?.data?.message ||
        error.message ||
        "Unable to add website."
      );
    } finally {
      setSavingWebsite(false);
    }
  } 

  const handleViewScan = async (scanId) => {
  try {
    setLoadingReport(true);
    setReportError("");
    setSelectedScan(null);

    const data = await getScanDetails(scanId);
    setSelectedCategory("All");
    setSelectedScan(data.scan);
  } catch (error) {
    setReportError(
      error.response?.data?.message ||
      "Unable to load scan report."
    );
  } finally {
    setLoadingReport(false);
  }
};

const handleDownloadReport = async (scanId) => {
  try {
    setDownloadingId(scanId);
    await downloadScanReport(scanId);
  } catch (error) {
    console.error("Report download failed:", error);
    alert("Unable to download the report. Please try again.");
  } finally {
    setDownloadingId(null);
  }
};

const refreshScanHistory = async () => {
  const results = await Promise.all(
    websites.map((website) => getScanHistory(website._id))
  );

  const allScans = results.flatMap((result, index) =>
    (result.scans || []).map((scan) => ({
      ...scan,
      websiteName: websites[index].name,
    }))
  );

  allScans.sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  setScans(allScans);
};

const handleStartScan = async (websiteId) => {
  try {
    setScanningWebsiteId(websiteId);

    await startScan(websiteId);
    await refreshScanHistory();

  } catch (error) {
    console.error("Scan failed:", error);
    alert(
      error.response?.data?.message ||
      "The website scan could not be completed."
    );
  } finally {
    setScanningWebsiteId(null);
  }
};

  return (
    <div className="app-layout">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
      />

      <main className="main-content">
        <Header activePage={activePage} />

        <div className="dashboard-content">

          {/* Welcome section */}
          <div className="welcome-section">
            <div>
              <p className="eyebrow">
                QUALITY CONTROL CENTER
              </p>

              <h1>Website QA Overview</h1>

              <p>
                Welcome, {user?.name || "User"}. Monitor website
                health and discover issues before they impact users.
              </p>

              <p>{user?.email}</p>
            </div>

            <div className="date-label">
              December 2026
            </div>
          </div>

          {/* Add website section */}
          <section className="scan-section">
            <div className="scan-heading">
              <div className="scan-icon">
                <Globe size={23} />
              </div>

              <div>
                <h2>Add a website to your workspace</h2>
                <p>
                  Register a website to manage its quality checks.
                </p>
              </div>
            </div>

            <form
              className="scan-form"
              onSubmit={handleScan}
            >
              <div className="url-input">
                <Globe size={19} />

                <input
                  type="url"
                  placeholder="https://yourwebsite.com"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  required
                />
              </div>

              <button
                className="primary-button"
                type="submit"
                disabled={savingWebsite}
              >
                <Plus size={18} />
                {savingWebsite ? "Adding..." : "Add Website"}
              </button>
            </form>

            {websiteError && (
              <p role="alert" className="login-error">
                {websiteError}
              </p>
            )}

            {websiteSuccess && (
              <p role="status">
                {websiteSuccess}
              </p>
            )}

            <span className="scan-note">
              <LockKeyhole size={14} />
              Only register websites you own or have permission to test.
            </span>
          </section>

          {/* Statistics */}
          <section className="stats-grid">
            <StatCard
              title="Total Scans"
              value={totalScans}
              description="All-time website scans"
              icon={Globe}
              color="blue"
            />

            <StatCard
              title="Broken Links"
              value={currentBrokenLinks}
              description="Across previous scans"
              icon={Link2}
              color="orange"
            />

            <StatCard
              title="Image Issues"
              value={currentImageIssues}
              description="Failed image checks"
              icon={Image}
              color="purple"
            />

            <StatCard
              title="Total Issues"
              value={currentTotalIssues}
              description="Issues detected"
              icon={AlertTriangle}
              color="red"
            />
          </section>

          {/* Real website list */}
          <section className="activity-section">
            <div className="section-heading">
              <div>
                <h2>Your Websites</h2>
                <p>
                  Websites registered in your QA workspace.
                </p>
              </div>
            </div>

            {loadingWebsites ? (
              <p>Loading websites...</p>
            ) : websites.length === 0 ? (
              <p>No websites added yet.</p>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>WEBSITE</th>
                      <th>URL</th>
                      <th>STATUS</th>
                      <th>ACTION</th>
                    </tr>
                  </thead>

                  <tbody>
                    {websites.map((website) => (
                      <tr key={website._id}>
                        <td>
                          <div className="website-name">
                            <Globe size={17} />
                            {website.name}
                          </div>
                        </td>

                        <td>
                          <a
                            href={website.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {website.url}
                          </a>
                        </td>

                        <td>
  {website.status}
</td>

<td>
  <button
    onClick={() => handleStartScan(website._id)}
    disabled={scanningWebsiteId === website._id}
  >
    {scanningWebsiteId === website._id
      ? "Scanning..."
      : "Scan"}
  </button>
</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Recent scans - still demonstration data */}
          <section className="activity-section">
            <div className="section-heading">
              <div>
                <h2>Recent website scans</h2>
                <p>
                  Review your latest website quality reports.
                </p>
              </div>

              <button className="text-button">
                View all <ArrowRight size={16} />
              </button>
            </div>

            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>WEBSITE</th>
                    <th>SCAN DATE</th>
                    <th>PAGES</th>
                    <th>ISSUES</th>
                    <th>STATUS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>

                <tbody>
  {loadingScans ? (
    <tr>
      <td colSpan="6">Loading scan history...</td>
    </tr>
  ) : scanError ? (
    <tr>
      <td colSpan="6">{scanError}</td>
    </tr>
  ) : scans.length === 0 ? (
    <tr>
      <td colSpan="6">No scans available yet.</td>
    </tr>
  ) : (
    scans.map((scan) => (
      <tr key={scan._id}>
        <td>
          <div className="website-name">
            <Globe size={17} />
            {scan.websiteName}
          </div>
        </td>

        <td>
          {new Date(scan.createdAt).toLocaleString()}
        </td>

        <td>{scan.summary?.totalPages ?? 0}</td>

        <td>{scan.summary?.totalIssues ?? 0}</td>

        <td>
          <span className="status-badge">
            <span className="status-dot" />
            {scan.status}
          </span>
        </td>

        <td>
         <button
  className="action-button"
  aria-label="View scan"
  onClick={() => handleViewScan(scan._id)}
>
  <ArrowUpRight size={18} />
</button>

          {scan.status === "completed" && (
            <button
              className="action-button"
              aria-label="Download Word report"
              title="Download Word report (.docx)"
              disabled={downloadingId === scan._id}
              onClick={() => handleDownloadReport(scan._id)}
            >
              <Download size={18} />
            </button>
          )}
        </td>
      </tr>
    ))
  )}
</tbody>
              </table>
            </div>
          </section>

           {/* Selected Scan Report */}
{loadingReport && (
  <section className="activity-section">
    <p>Loading scan report...</p>
  </section>
)}

{reportError && (
  <section className="activity-section">
    <p className="login-error">{reportError}</p>
  </section>
)}

{selectedScan && (
  <section className="activity-section">
    <div className="section-heading">
      <div>
        <h2>Scan Report Details</h2>
        <p>
          {selectedScan.website?.name || "Website"} —{" "}
          {selectedScan.website?.url || ""}
        </p>
      </div>

      <div className="report-actions">
        <button
          className="primary-button"
          disabled={downloadingId === selectedScan._id}
          onClick={() => handleDownloadReport(selectedScan._id)}
        >
          <Download size={18} />
          {downloadingId === selectedScan._id ? "Preparing..." : "Download Word Report"}
        </button>

        <button
          className="text-button"
          onClick={() => setSelectedScan(null)}
        >
          Close Report
        </button>
      </div>
    </div>

    <p className="finding-description">
      Automated checks cover accessible pages declared in sitemap.xml.
      The starting page is included even when it is not listed in the sitemap.
    </p>

    {selectedScan.status === "failed" && (
      <p role="alert" className="login-error">
        Scan could not be completed:{" "}
        {selectedScan.errorMessage || "The website returned an unexpected scan error."}
      </p>
    )}

    <div className="stats-grid">
      <StatCard
        title="Total Issues"
        value={selectedScan.summary?.totalIssues ?? 0}
        icon={AlertTriangle}
        color="red"
      />

      <StatCard
        title="Critical Issues"
        value={selectedScan.summary?.criticalIssues ?? 0}
        icon={AlertTriangle}
        color="orange"
      />

      <StatCard
        title="Pages Scanned"
        value={selectedScan.summary?.totalPages ?? 0}
        icon={Globe}
        color="blue"
      />
    </div>

    {(selectedScan.pages || []).length > 0 && (
      <div className="page-overview">
        <h3>Pages inspected</h3>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>PAGE URL</th>
                <th>HTTP STATUS</th>
                <th>ISSUES</th>
              </tr>
            </thead>
            <tbody>
              {selectedScan.pages.map((page, index) => (
                <tr key={`${page.url}-${index}`}>
                  <td>{page.url}</td>
                  <td>{page.statusCode || "Failed"}</td>
                  <td>{page.issueCount || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )}

    {selectedScan.pageScreenshot && (
      <div className="page-overview">
        <h3>Page as scanned</h3>
        <AuthImage
          scanId={selectedScan._id}
          fileName={selectedScan.pageScreenshot}
          alt="Screenshot of the scanned page"
        />
      </div>
    )}

    <div className="severity-grid">
  <div className="severity-card critical-card">
    <span>Critical</span>
    <h2>{severityCounts.critical}</h2>
  </div>

  <div className="severity-card high-card">
    <span>High</span>
    <h2>{severityCounts.high}</h2>
  </div>

  <div className="severity-card medium-card">
    <span>Medium</span>
    <h2>{severityCounts.medium}</h2>
  </div>

  <div className="severity-card low-card">
    <span>Low</span>
    <h2>{severityCounts.low}</h2>
  </div>
</div>

    <div className="findings-header">
  <h3>Findings</h3>

  <div className="category-filters">
    {["All", "SEO", "Structured Data", "Accessibility", "Links"].map(
      (category) => (
        <button
          key={category}
          className={`category-filter ${
            selectedCategory === category ? "active" : ""
          }`}
          onClick={() => setSelectedCategory(category)}
        >
          {category}
        </button>
      )
    )}
  </div>
</div>

   
{selectedScan.findings?.length > 0 ? (
  selectedScan.findings.filter(
    (finding) =>
      selectedCategory === "All" ||
      finding.category === selectedCategory
  ).length > 0 ? (
    selectedScan.findings
      .filter(
        (finding) =>
          selectedCategory === "All" ||
          finding.category === selectedCategory
      )
      .map((finding, index) => (
        <div key={index} className="scan-finding">
          <div className="finding-top">
            <h4>{finding.title}</h4>
            <span className={`finding-severity ${finding.severity?.toLowerCase() || "info"}`}>
              {finding.severity}
            </span>
          </div>

          <p className="finding-description">
            {finding.description || "No additional description available."}
          </p>

          <div className="finding-details">
            <p><strong>Category:</strong> {finding.category}</p>
            <p><strong>Page:</strong> {finding.elementUrl || finding.pageUrl}</p>
            {finding.affectedCount > 1 && (
              <p><strong>Occurrences:</strong> {finding.affectedCount}</p>
            )}

            {finding.evidence && (
              <pre className="finding-evidence">{finding.evidence}</pre>
            )}

            {finding.screenshot && (
              <figure className="finding-screenshot">
                <AuthImage
                  scanId={selectedScan._id}
                  fileName={finding.screenshot}
                  alt={`Screenshot showing: ${finding.title}`}
                />
                <figcaption>Problem highlighted in red on the live page</figcaption>
              </figure>
            )}

            <div className="finding-recommendation">
              <strong>Recommendation:</strong>{" "}
              {finding.recommendation || "No recommendation available."}
            </div>
          </div>
        </div>
      ))
  ) : (
    <p>No findings in the {selectedCategory} category.</p>
  )
) : (
  <p>No findings recorded for this scan.</p>
)}

  </section>
)}

          <footer className="dashboard-footer">
            DViO QA · Website Quality Intelligence Platform

            <button onClick={onLogout}>
              Sign out
            </button>
          </footer>

        </div>
      </main>
    </div>
  );
}

export default Dashboard;
