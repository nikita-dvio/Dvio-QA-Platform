
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  timeout: 120000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach or remove JWT for API requests
export const setAuthToken = (token) => {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
};

// Backend health check
export const checkBackendHealth = async () => {
  const response = await api.get("/health");
  return response.data;
};

// Get websites belonging to logged-in user
export const getWebsites = async () => {
  const response = await api.get("/websites");
  return response.data;
};

// Add a new website
export const createWebsite = async (websiteData) => {
  const response = await api.post("/websites", websiteData);
  return response.data;
};

export const getScanHistory = async (websiteId) => {
  const response = await api.get(`/scans/website/${websiteId}`);
  return response.data;
};

export const startScan = async (websiteId) => {
  const response = await api.post(`/scans/${websiteId}`);
  return response.data;
};

export const getScanDetails = async (scanId) => {
  const response = await api.get(`/scans/details/${scanId}`);
  return response.data;
};

// Download the Word report of a scan and hand it to the browser.
export const downloadScanReport = async (scanId, fallbackName = "DViO-QA-Report.docx") => {
  const response = await api.get(`/scans/${scanId}/report`, { responseType: "blob" });

  const disposition = response.headers["content-disposition"] || "";
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const fileName = match?.[1] || fallbackName;

  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

// Screenshots are private, so they are fetched with the auth token as blobs.
export const fetchScanScreenshot = async (scanId, fileName) => {
  const response = await api.get(`/scans/${scanId}/screenshots/${fileName}`, {
    responseType: "blob",
  });
  return URL.createObjectURL(response.data);
};

export default api;
