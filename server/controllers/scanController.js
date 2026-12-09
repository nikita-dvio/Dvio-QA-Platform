
import { executeScan } from "../services/scanService.js";
import fs from "node:fs/promises";
import path from "node:path";
import Scan from "../models/Scan.js";
import Website from "../models/Website.js";
import { generateScanReport } from "../services/reportGenerator.js";
import { scanDirectory, isSafeFileName } from "../utils/scanFiles.js";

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

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to complete website scan.",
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
