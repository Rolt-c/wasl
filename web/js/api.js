// Optional Wasl API client. Set <meta name="wasl-api" content="https://your-api-host"> in index.html to enable.
// When the API is missing or down, the UI uses the in-browser engine (routing.js), so the demo never breaks.
const meta = document.querySelector('meta[name="wasl-api"]');
// On localhost with no meta value, try the API's local dev address (dotnet run) automatically.
const localDev = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:5080' : '';
export const apiBase = ((meta?.content ?? '').trim() || localDev).replace(/\/$/, '');

async function call(path, init = {}, timeoutMs = 6000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(apiBase + path, { ...init, signal: ctl.signal, headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) } });
    if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
    return res.status === 204 ? null : res.json();
  } finally { clearTimeout(timer); }
}

export async function apiHealthy() {
  if (!apiBase) return false;
  try { await call('/api/health', {}, 2500); return true; } catch { return false; }
}
export const apiPlan = (input) => call('/api/routes/plan', { method: 'POST', body: JSON.stringify(input) });
export const apiSavePlan = (input) => call('/api/plans', { method: 'POST', body: JSON.stringify({ input }) });
export const apiLoadPlan = (code) => call(`/api/plans/${encodeURIComponent(code)}`);
