export function handleDomainMigrationAndRedirect() {
  if (typeof window === 'undefined') return;

  const TARGET_ORIGIN = 'https://smartcontrol01.vercel.app';
  const currentHostname = window.location.hostname;
  const isTargetDomain = currentHostname === 'smartcontrol01.vercel.app' || currentHostname.includes('smartcontrol01');
  const isLocalhost = currentHostname === 'localhost' || currentHostname === '127.0.0.1';

  // 1. Check if we arrived with migration data (?migrate=...)
  const params = new URLSearchParams(window.location.search);
  const migrateData = params.get('migrate');
  if (migrateData) {
    try {
      const decodedJson = decodeURIComponent(atob(migrateData));
      const parsedData = JSON.parse(decodedJson);
      if (parsedData && typeof parsedData === 'object') {
        for (const [key, value] of Object.entries(parsedData)) {
          if (typeof value === 'string') {
            localStorage.setItem(key, value);
          }
        }
      }
      // Clean URL parameters without reloading
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);
    } catch (e) {
      console.error('Migration data import failed:', e);
    }
  }

  // 2. If not on target domain and not localhost (and not skipped), package localStorage and redirect
  if (!isTargetDomain && !isLocalhost && !sessionStorage.getItem('skip_migration_redirect')) {
    try {
      const storageData: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
          const val = localStorage.getItem(key);
          if (val !== null) {
            storageData[key] = val;
          }
        }
      }

      const jsonStr = JSON.stringify(storageData);
      const encodedData = btoa(encodeURIComponent(jsonStr));

      // Prevent infinite loops
      sessionStorage.setItem('skip_migration_redirect', '1');

      // Redirect to target URL with migrate param
      window.location.replace(`${TARGET_ORIGIN}/?migrate=${encodeURIComponent(encodedData)}`);
    } catch (e) {
      console.error('Migration redirect failed:', e);
    }
  }
}
