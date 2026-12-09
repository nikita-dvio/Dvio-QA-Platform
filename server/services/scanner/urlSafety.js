
import dns from "node:dns/promises";
import net from "node:net";

const isPrivateIPv4 = (ip) => {
  const parts = ip.split(".").map(Number);

  if (parts.length !== 4 || parts.some((part) => part < 0 || part > 255)) {
    return true;
  }

  const [a, b] = parts;

  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
};

const isPrivateIPv6 = (ip) => {
  const normalized = ip.toLowerCase().split("%")[0];

  return (
    normalized === "::" ||
    normalized === "::1" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    /^fe[89ab]/.test(normalized) ||
    normalized.startsWith("::ffff:")
  );
};

export const isSafePublicUrl = async (value) => {
  try {
    const url = new URL(value);

    if (!["http:", "https:"].includes(url.protocol)) {
      return false;
    }

    if (url.username || url.password) {
      return false;
    }

    if (url.port && !["80", "443"].includes(url.port)) {
      return false;
    }

    const hostname = url.hostname.toLowerCase();

    if (
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      !hostname.includes(".")
    ) {
      return false;
    }

    if (net.isIP(hostname)) {
      if (net.isIP(hostname) === 4) {
        return !isPrivateIPv4(hostname);
      }

      return !isPrivateIPv6(hostname);
    }

    const addresses = await dns.lookup(hostname, {
      all: true,
      verbatim: true,
    });

    if (addresses.length === 0) {
      return false;
    }

    return addresses.every(({ address }) => {
      const version = net.isIP(address);

      if (version === 4) return !isPrivateIPv4(address);
      if (version === 6) return !isPrivateIPv6(address);

      return false;
    });
  } catch {
    return false;
  }
};
