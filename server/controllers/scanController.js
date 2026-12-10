
import { executeScan } from "../services/scanService.js";
import fs from "node:fs/promises";
import path from "node:path";
import Scan from "../models/Scan.js";
import Website from "../models/Website.js";
import { generateScanReport } from "../services/reportGenerator.js";
import { scanDirectory, isSafeFileName } from "../utils/scanFiles.js";

const classifyScanError = (error) => {
  const raw = String(error?.message || "");
  const message = raw.toLowerCase();

  if (message.includes("timed out") || message.includes("timeout") || message.includes("navigation")) {
    return {
      status: 504,
      code: "PAGE_TIMEOUT",
      message: "The website took too long to respond. Please try again later.",
    };
  }

  if (
    message.includes("cert") ||
    message.includes("certificate") ||
    message.includes("ssl") ||
    message.includes("tls")
  ) {
    return {
      status: 502,
      code: "SSL_ERROR",
      message: "The website has an invalid or unavailable SSL certificate.",
    };
  }

  if (
    message.includes("net::err") ||
    message.includes("dns") ||
    message.includes("name_not_resolved") ||
    message.includes("could not be reached")
  ) {
    return {
      status: 502,
      code: "PAGE_UNREACHABLE",
      message: "The website could not be reached from the scanner.",
    };
  }

  if (message.includes("unsafe") || message.includes("blocked") || message.includes("access denied")) {
    return {
      status: 400,
      code: "UNSAFE_URL",
      message: "This URL is blocked because it is unsafe or cannot be scanned.",
    };
  }

  if (message.includes("invalid") || message.includes("unsupported protocol")) {
    return {
      status: 400,
      code: "INVALID_URL",
      message: "Please provide a valid public HTTP or HTTPS website URL.",
    };
  }

  if (message.includes("403") || message.includes("401")) {
    return {
      status: 502,
      code: "ACCESS_DENIED_BY_TARGET",
      message: "The website blocked automated access. The scan may need a login or developer permission.",
    };
  }

  if (message.includes("http") || message.includes("status")) {
    return {
      status: 502,
      code: "HTTP_ERROR",
      message: "The website returned an HTTP error, so the page could not be inspected.",
    };
  }

  return {
    status: 400,
    code: "SCAN_FAILED",
    message: "The website scan could not be completed.",
  };
};

// @desc    Start a website scan
// @route   POST /api/scans/:websiteId
// @access  Private
export const startScan = async (req, res) => {
  try {
    const { websiteId } = req.params;

    const scan = await executeScan(
      websiteId,
      req.user._id
    );

    return res.status(201).json({
      success: true,
      message: "Website scan completed successfully.",
      scan,
    });
  } catch (error) {
    console.error("Start scan error:", error.message);
    const scanError = classifyScanError(error);

    return res.status(scanError.status).json({
      success: false,
      code: scanError.code,
      message: scanError.message,
      details: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};


// @desc    Get scan history for a website
// @route   GET /api/scans/website/:websiteId
// @access  Private
export const getWebsiteScanHistory = async (req, res) => {
  try {
    const { websiteId } = req.params;

    const scans = await Scan.find({
      website: websiteId,
      initiatedBy: req.user._id,
    })
      .sort({ createdAt: -1 })
      .select("-findings");

    return res.status(200).json({
      success: true,
      count: scans.length,
      scans,
    });
  } catch (error) {
    console.error("Scan history error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve scan history.",
    });
  }
};



// @desc    Get complete details of a scan
// @route   GET /api/scans/details/:scanId
// @access  Private
export const getScanDetails = async (req, res) => {
  try {
    const { scanId } = req.params;

    const scan = await Scan.findOne({
      _id: scanId,
      initiatedBy: req.user._id,
    }).populate("website", "name url");

    if (!scan) {
      return res.status(404).json({
        success: false,
        message: "Scan not found.",
      });
    }

    return res.status(200).json({
      success: true,
      scan,
    });
  } catch (error) {
    console.error("Scan details error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve scan details.",
    });
  }
};

// @desc    Download the Word (.docx) report of a scan
// @route   GET /api/scans/:scanId/report
// @access  Private
export const downloadScanReport = async (req, res) => {
  try {
    const scan = await Scan.findOne({
      _id: req.params.scanId,
      initiatedBy: req.user._id,
      status: "completed",
    });

    if (!scan) {
      return res.status(404).json({ success: false, message: "Completed scan not found." });
    }

    const website = await Website.findById(scan.website);
    const scanDir = scanDirectory(scan._id);
    const fileName = scan.reportFile || "report.docx";
    const filePath = path.join(scanDir, fileName);

    // Rebuild the report if the file is missing (e.g. cleaned from disk).
    try {
      await fs.access(filePath);
    } catch {
      await fs.mkdir(scanDir, { recursive: true });
      scan.reportFile = await generateScanReport({ scan, website, scanDir, fileName: "report.docx" });
      scan.reportGeneratedAt = new Date();
      await scan.save();
    }

    const safeName = (website?.name || "website").replace(/[^a-z0-9.-]+/gi, "_");
    const stamp = new Date(scan.completedAt || scan.createdAt).toISOString().slice(0, 10);

    return res.download(
      path.join(scanDir, scan.reportFile),
      `DViO-QA-Report_${safeName}_${stamp}.docx`
    );
  } catch (error) {
    console.error("Report download error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to prepare the report." });
  }
};

// @desc    Get a screenshot captured during a scan
// @route   GET /api/scans/:scanId/screenshots/:fileName
// @access  Private
export const getScanScreenshot = async (req, res) => {
  try {
    const { scanId, fileName } = req.params;

    if (!isSafeFileName(fileName) || !/\.(jpe?g|png)$/i.test(fileName)) {
      return res.status(400).json({ success: false, message: "Invalid file name." });
    }

    const owned = await Scan.exists({ _id: scanId, initiatedBy: req.user._id });
    if (!owned) {
      return res.status(404).json({ success: false, message: "Scan not found." });
    }

    const filePath = path.join(scanDirectory(scanId), fileName);
    await fs.access(filePath);

    res.set("Cache-Control", "private, max-age=3600");
    return res.sendFile(filePath);
  } catch {
    return res.status(404).json({ success: false, message: "Screenshot not found." });
  }
};
