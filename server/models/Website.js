
import mongoose from "mongoose";

const websiteSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Website name is required"],
      trim: true,
      maxlength: 100,
    },

    url: {
      type: String,
      required: [true, "Website URL is required"],
      trim: true,
    },

    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    status: {
      type: String,
      enum: ["active", "paused"],
      default: "active",
    },

    lastScannedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate website URLs for the same owner
websiteSchema.index(
  { owner: 1, url: 1 },
  { unique: true }
);

const Website = mongoose.model("Website", websiteSchema);

export default Website;
