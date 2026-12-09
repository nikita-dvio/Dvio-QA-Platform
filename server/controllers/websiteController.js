
import Website from "../models/Website.js";

// @desc    Add a new website
// @route   POST /api/websites
// @access  Private
export const createWebsite = async (req, res) => {
  try {
    const { name, url, description } = req.body;

    if (!name?.trim() || !url?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Website name and URL are required.",
      });
    }

    let normalizedUrl;

    try {
      const parsedUrl = new URL(url.trim());

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        throw new Error("Unsupported protocol");
      }

      normalizedUrl = parsedUrl.toString().replace(/\/$/, "");
    } catch {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid HTTP or HTTPS URL.",
      });
    }

    const website = await Website.create({
      name: name.trim(),
      url: normalizedUrl,
      description: description?.trim() || "",
      owner: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Website added successfully.",
      website,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You have already added this website.",
      });
    }

    console.error("Create website error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to add website.",
    });
  }
};

// @desc    Get websites belonging to logged-in user
// @route   GET /api/websites
// @access  Private
export const getWebsites = async (req, res) => {
  try {
    const websites = await Website.find({
      owner: req.user._id,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: websites.length,
      websites,
    });
  } catch (error) {
    console.error("Get websites error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve websites.",
    });
  }
};
