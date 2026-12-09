import { useEffect, useState } from "react";
import { fetchScanScreenshot } from "../services/api";

// Loads a protected screenshot (needs the JWT) and shows it.
// Click opens the full-size image in a new tab.
function AuthImage({ scanId, fileName, alt, className = "evidence-image" }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl;
    let cancelled = false;

    fetchScanScreenshot(scanId, fileName)
      .then((url) => {
        objectUrl = url;
        if (!cancelled) setSrc(url);
      })
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [scanId, fileName]);

  if (failed) return <p className="evidence-missing">Screenshot unavailable.</p>;
  if (!src) return <div className="evidence-skeleton" aria-label="Loading screenshot" />;

  return (
    <a href={src} target="_blank" rel="noreferrer" title="Open full size">
      <img className={className} src={src} alt={alt} loading="lazy" />
    </a>
  );
}

export default AuthImage;
