import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const SCANS_ROOT = path.resolve(__dirname, "..", "uploads", "scans");

export const scanDirectory = (scanId) => path.join(SCANS_ROOT, String(scanId));

// Only plain file names are allowed – blocks path traversal like ../../.env
export const isSafeFileName = (name) => /^[A-Za-z0-9._-]+$/.test(name || "");
