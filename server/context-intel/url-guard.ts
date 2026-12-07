// SSRF guard for user-supplied URLs (RF-08 contextual intelligence). Only https on the default port,
// no embedded credentials, no IP literals or localhost names, and only allowlisted hostnames.
// Hostname allowlisting is the primary control; deployments should also pin resolved addresses
// at the HTTP agent so a hostile DNS answer cannot reach a private network (recorded follow-up).

const ipv4 = /^\d{1,3}(\.\d{1,3}){3}$/;

function refuse(): never {
  throw new Error('URL_NOT_ALLOWED: the URL is not an allowlisted public https page.');
}

export function assertFetchableUrl(raw: string, allowedHosts: readonly string[]): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return refuse();
  }
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const literal = ipv4.test(host) || host.includes(':');
  const local = host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal');
  if (url.protocol !== 'https:' || url.username || url.password || (url.port !== '' && url.port !== '443') || literal || local) refuse();
  if (!allowedHosts.map((item) => item.toLowerCase()).includes(host)) refuse();
  return url;
}
