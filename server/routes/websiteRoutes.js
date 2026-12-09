
import express from "express";

import {
  createWebsite,
  getWebsites,
} from "../controllers/websiteController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// All website routes require authentication
router.use(protect);

// Add a website
router.post("/", createWebsite);

// Get logged-in user's websites
router.get("/", getWebsites);

export default router;
