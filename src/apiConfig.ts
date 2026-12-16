const EXPLICIT_CLOUD_ORIGIN = (
  (import.meta.env.VITE_CLOUD_API_URL as string | undefined) || ''
).trim();

export function hasBackendApi(): boolean {
  if (typeof window === 'undefined') return false;
  if (EXPLICIT_CLOUD_ORIGIN.length > 0) return true;
  const host = window.location.hostname.toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app');
}

export function apiUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (!EXPLICIT_CLOUD_ORIGIN) {
    return `.${clean}`;
  }
  return `${EXPLICIT_CLOUD_ORIGIN.replace(/\/+$/, '')}${clean}`;
}

export function wsUrl(pathWithQuery: string): string {
  const clean = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;
  if (!EXPLICIT_CLOUD_ORIGIN) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}${clean}`;
  }
  const parsed = new URL(EXPLICIT_CLOUD_ORIGIN);
  const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProto}//${parsed.host}${clean}`;
}
