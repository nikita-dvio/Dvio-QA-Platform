
import express from "express";

import {
  startScan,
  getWebsiteScanHistory,
  getScanDetails,
  downloadScanReport,
  getScanScreenshot,
} from "../controllers/scanController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

// Get scan history for a website.
router.get("/website/:websiteId", getWebsiteScanHistory);
router.get("/details/:scanId", getScanDetails);
router.get("/:scanId/report", downloadScanReport);
router.get("/:scanId/screenshots/:fileName", getScanScreenshot);

// Start a new website scan.
router.post("/:websiteId", startScan);

export default router;
