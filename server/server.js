
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import websiteRoutes from "./routes/websiteRoutes.js";
import scanRoutes from "./routes/scanRoutes.js";

// Load environment variables
dotenv.config();

const app = express();

// Middleware
app.use(cors({ exposedHeaders: ["Content-Disposition"] }));
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/websites", websiteRoutes);
app.use("/api/scans", scanRoutes);

// Home API
app.get("/", (req, res) => {
    res.send("Welcome to DViO QA!");
});

// Health Check API
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "DViO QA Backend is running!",
        status: "Healthy"
    });
});

// Start server only after database connection
const startServer = async () => {
    try {
        await connectDB();

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`DViO QA server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
