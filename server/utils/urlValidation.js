const isPrivateOrLoopbackHost = (rawHostname = '') => {
  const host = String(rawHostname || '')
    .toLowerCase()
    .replace(/^\[|\]$/g, '');

  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host === '0.0.0.0') {
    return true;
  }

  // IPv6 loopback / unique local / link-local / IPv4-mapped loopback
  if (
    host === '::1' ||
    host === '::' ||
    /^fc[0-9a-f]{2}:/i.test(host) ||
    /^fd[0-9a-f]{2}:/i.test(host) ||
    /^fe[89ab][0-9a-f]:/i.test(host) ||
    host.startsWith('::ffff:127.') ||
    host.startsWith('::ffff:10.') ||
    host.startsWith('::ffff:192.168.') ||
    host.startsWith('::ffff:169.254.') ||
    /^::ffff:172\.(1[6-9]|2\d|3[0-1])\./i.test(host)
  ) {
    return true;
  }

  // IPv4 literal checks
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1).map(Number);
    if (octets.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }

  return false;
};

const isValidUrl = (url, disallowedHosts = []) => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }

    // Reject embedded credentials (common phishing vector)
    if (parsed.username || parsed.password) {
      return false;
    }

    // Reject loopback, private networks, and cloud metadata endpoints
    if (isPrivateOrLoopbackHost(parsed.hostname)) {
      return false;
    }

    const hostList = Array.isArray(disallowedHosts) ? disallowedHosts : [disallowedHosts];
    const targetHost = parsed.host.toLowerCase();
    for (const blocked of hostList) {
      if (blocked && targetHost === String(blocked).toLowerCase()) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
};

const normalizeUrl = (url = '') => {
  const parsed = new URL(String(url).trim());
  parsed.protocol = parsed.protocol.toLowerCase();
  parsed.hostname = parsed.hostname.toLowerCase();
  return parsed.toString();
};

const escapeRegex = (value = '') => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { isValidUrl, isPrivateOrLoopbackHost, normalizeUrl, escapeRegex };
