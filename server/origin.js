const localOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3001', 'http://127.0.0.1:3001'];

// Vite can proxy a same-origin browser request to another local port.
// Trust only these explicit dev origins and any operator-configured origins.
export function isAllowedOrigin(origin, host, configured = '') {
 if (!origin) return true;
 try {
  const parsed = new URL(origin);
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== origin) return false;
  if (parsed.host === host) return true;
  const allowed = new Set([...localOrigins, ...configured.split(',').map(s => s.trim()).filter(Boolean)]);
  return allowed.has(parsed.origin);
 } catch { return false; }
}
