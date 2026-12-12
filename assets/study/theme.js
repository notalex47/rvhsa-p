/* Set the theme before the stylesheets paint. */
(() => {
  const key = 'rvhs-theme';
  const options = ['system', 'light', 'dark'];
  const system = matchMedia('(prefers-color-scheme: dark)');
  let preference = 'system';

  function apply() {
    const dark = preference === 'dark' || (preference === 'system' && system.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b192e' : '#13294b');
  }

  function read() {
    try {
      const value = localStorage.getItem(key);
      preference = options.includes(value) ? value : 'system';
    } catch { /* The current page and system setting still work without storage. */ }
    apply();
  }

  globalThis.rvhsTheme = {
    get preference() { return preference; },
    set(value) {
      if (!options.includes(value)) return false;
      preference = value;
      apply();
      try {
        localStorage.setItem(key, value);
        return true;
      } catch { return false; }
    }
  };
  read();
  system.addEventListener('change', apply);
  window.addEventListener('pageshow', event => { if (event.persisted) read(); });
  window.addEventListener('storage', event => { if (event.key === key || event.key === null) read(); });
})();
