const DEFAULT_CLOUD_ORIGIN =
  (import.meta.env.VITE_CLOUD_API_URL as string | undefined) ||
  'https://ais-pre-odudmpyclilv64tijpabrk-100951564919.asia-southeast1.run.app';

export function getApiBase(): string {
  if (typeof window === 'undefined') return '.';
  const host = window.location.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app')) {
    return '.';
  }
  return DEFAULT_CLOUD_ORIGIN.replace(/\/+$/, '');
}

export function apiUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBase();
  return base === '.' ? `.${clean}` : `${base}${clean}`;
}

export function wsUrl(pathWithQuery: string): string {
  const clean = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;
  const base = getApiBase();
  if (base === '.') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}${clean}`;
  }
  const parsed = new URL(base);
  const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProto}//${parsed.host}${clean}`;
}

export function isRemoteCloudHost(): boolean {
  return getApiBase() !== '.';
}
