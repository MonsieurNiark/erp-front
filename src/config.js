const defaultConfig = {
  apiBaseUrl: 'http://127.0.0.1:8081/api'
};

let cachedConfig;

export async function loadConfig() {
  if (cachedConfig) {
    return cachedConfig;
  }

  try {
    const response = await fetch('/config.json', { cache: 'no-store' });
    cachedConfig = response.ok ? { ...defaultConfig, ...(await response.json()) } : defaultConfig;
  } catch {
    cachedConfig = defaultConfig;
  }

  return cachedConfig;
}
