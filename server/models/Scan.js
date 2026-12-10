
import mongoose from "mongoose";

const scanSchema = new mongoose.Schema(
  {
    website: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Website",
      required: true,
    },

    initiatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    status: {
      type: String,
      enum: ["pending", "running", "completed", "failed"],
      default: "pending",
    },

    scanType: {
      type: String,
      enum: ["full", "links", "images", "seo", "responsive", "performance"],
      default: "full",
    },

    summary: {
      totalPages: { type: Number, default: 0 },
      totalIssues: { type: Number, default: 0 },
      imageIssues: { type: Number, default: 0 },
      criticalIssues: { type: Number, default: 0 },
      majorIssues: { type: Number, default: 0 },
      minorIssues: { type: Number, default: 0 },
    },

    linkSummary: {
      totalLinks: { type: Number, default: 0 },
      checkedLinks: { type: Number, default: 0 },
      notCheckedLinks: { type: Number, default: 0 },
      skippedLinks: { type: Number, default: 0 },
      workingLinks: { type: Number, default: 0 },
      brokenLinks: { type: Number, default: 0 },
      blockedLinks: { type: Number, default: 0 },
    },

    pages: [
      {
        url: String,
        finalUrl: String,
        statusCode: Number,
        title: String,
        issueCount: { type: Number, default: 0 },
        jsonLdTypes: [String],
        screenshot: String,
      },
    ],

    findings: [
      {
        category: {
          type: String,
          enum: ["Links", "SEO", "Accessibility", "Structured Data", "Responsive", "Performance"],
          required: true,
        },

        severity: {
          type: String,
          enum: ["critical", "high", "medium", "low", "info"],
          default: "low",
        },

        title: {
          type: String,
          required: true,
        },

        description: String,

        affectedCount: {
         type: Number,
         default: 1,
        },

        pageUrl: String,

        elementUrl: String,

        finalUrl: String,

        statusCode: Number,

        recommendation: String,

        // Stable identifier of the rule that produced the finding.
        code: String,

        // Raw proof: HTML snippet, URL list or console output.
        evidence: String,

        // File name of the highlighted screenshot (inside the scan folder).
        screenshot: String,
      },
    ],

    // Evidence & report files (stored under uploads/scans/<scanId>/).
    pageScreenshot: { type: String, default: null },
    reportFile: { type: String, default: null },
    reportGeneratedAt: { type: Date, default: null },

    errorMessage: {
      type: String,
      default: null,
    },

    startedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

scanSchema.index({ website: 1, createdAt: -1 });
scanSchema.index({ initiatedBy: 1, createdAt: -1 });
scanSchema.index({ status: 1 });

const Scan = mongoose.model("Scan", scanSchema);

export default Scan;
