const BACKEND_URL = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:3001';

export function startKeepAlive() {
  const ping = () => {
    fetch(`${BACKEND_URL}/health`).catch(() => {});
  };

  ping();
  setInterval(ping, 10 * 60 * 1000);
}