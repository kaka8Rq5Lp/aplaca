(() => {
  const cap = window.Capacitor;
  const isCapacitorNative = Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  const isNativeProtocol = location.protocol === 'capacitor:' || location.protocol === 'ionic:';
  const isNativeLocalHost = location.hostname === 'localhost' && !location.port && location.protocol === 'https:';
  const native = isCapacitorNative || isNativeProtocol || isNativeLocalHost;

  window.APLACA_NATIVE = native;
  window.APLACA_API_BASE = native ? 'https://aplaca.onrender.com' : '';

  if (!native) return;
  const root = document.documentElement;
  root.classList.add('native-app');
  const isAndroid = Boolean(cap && typeof cap.getPlatform === 'function' && cap.getPlatform() === 'android');

  // Chromium >= 140 (Android WebView) and iOS expose real safe-area insets when the page
  // uses viewport-fit=cover. On older Android WebViews Capacitor pads the WebView natively
  // and env(safe-area-inset-*) stays 0.
  const safeAreaPassedThrough = () => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';
    (document.body || root).appendChild(probe);
    const style = getComputedStyle(probe);
    const top = parseFloat(style.paddingTop) || 0;
    const bottom = parseFloat(style.paddingBottom) || 0;
    probe.remove();
    return top > 0 || bottom > 0;
  };

  // Android edge-to-edge: the top keeps the dark backdrop (light status bar icons), while
  // the bottom shows the light page, so the navigation bar icons switch to dark. On older
  // WebViews the theme's dark windowBackground shows behind both bars, so both stay dark
  // with light icons (SystemBars config default).
  const applyAndroidBars = () => {
    const bridge = window.Capacitor;
    if (!bridge || typeof bridge.getPlatform !== 'function' || bridge.getPlatform() !== 'android') return;
    if (!safeAreaPassedThrough()) return;
    try {
      const systemBars = bridge.Plugins && bridge.Plugins.SystemBars;
      if (!systemBars || typeof systemBars.setStyle !== 'function') return;
      const pending = systemBars.setStyle({ style: 'LIGHT', bar: 'NavigationBar' });
      if (pending && typeof pending.catch === 'function') pending.catch(() => {});
    } catch (error) {
      // Bridges without SystemBars keep the native default style.
    }
  };

  // In-app update notice (Android): compares the installed build with the latest version
  // announced by the backend and offers to download the APK in the system browser.
  const UPDATE_CHECK_INTERVAL = 5 * 60 * 1000;
  const UPDATE_DISMISSED_KEY = 'aplaca-update-dismissed';
  let lastUpdateCheck = 0;
  let updateCheckInFlight = false;

  const getAppInfo = () => new Promise((resolve) => {
    try {
      const appPlugin = cap && cap.Plugins && cap.Plugins.App;
      if (appPlugin && typeof appPlugin.getInfo === 'function') {
        Promise.resolve(appPlugin.getInfo()).then(resolve).catch(() => resolve(null));
        return;
      }
    } catch (error) {
      // Plugin indisponível: não há forma fiável de saber a versão instalada.
    }
    resolve(null);
  });

  const parseVersion = (value) => String(value || '').split(/[^\d]+/).map((part) => parseInt(part, 10) || 0);
  const compareVersionNames = (left, right) => {
    const a = parseVersion(left);
    const b = parseVersion(right);
    for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
      const diff = (a[index] || 0) - (b[index] || 0);
      if (diff !== 0) return diff;
    }
    return 0;
  };
  const isNewerVersion = (remote, current) => {
    const remoteCode = Number(remote && remote.versionCode);
    const currentCode = Number(current && current.build);
    if (Number.isFinite(remoteCode) && Number.isFinite(currentCode)) return remoteCode > currentCode;
    return compareVersionNames(remote && remote.versionName, current && current.version) > 0;
  };

  const startUpdateDownload = (remote) => {
    const fallback = `${window.APLACA_API_BASE || ''}/download/android`;
    const url = typeof remote.downloadUrl === 'string' && /^https?:\/\//i.test(remote.downloadUrl) ? remote.downloadUrl : fallback;
    const link = document.createElement('a');
    link.href = url;
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
  };

  const showUpdateBanner = (remote) => {
    if (document.querySelector('.update-banner')) return;
    const banner = document.createElement('div');
    banner.className = 'update-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'Atualização disponível');
    const icon = document.createElement('img');
    icon.src = '/icon-192.png';
    icon.alt = '';
    icon.className = 'install-banner-icon';
    const copy = document.createElement('p');
    copy.className = 'install-banner-text';
    copy.textContent = remote.versionName ? `Nova versão da APlaca disponível (v${remote.versionName}).` : 'Nova versão da APlaca disponível.';
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'install-banner-button';
    action.textContent = 'Atualizar';
    action.addEventListener('click', () => {
      startUpdateDownload(remote);
      action.textContent = 'A descarregar…';
      action.disabled = true;
      copy.textContent = 'A descarregar a atualização no browser. Abre a notificação de descarga para instalar por cima da versão atual; os dados mantêm-se.';
    });
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'install-banner-close';
    close.setAttribute('aria-label', 'Fechar aviso de atualização');
    close.textContent = '×';
    close.addEventListener('click', () => {
      try { localStorage.setItem(UPDATE_DISMISSED_KEY, String(remote.versionCode || remote.versionName || '')); } catch (error) {}
      banner.remove();
    });
    banner.append(icon, copy, action, close);
    document.body.append(banner);
  };

  const checkForAndroidUpdate = async () => {
    if (!isAndroid || updateCheckInFlight) return;
    if (Date.now() - lastUpdateCheck < UPDATE_CHECK_INTERVAL) return;
    lastUpdateCheck = Date.now();
    updateCheckInFlight = true;
    try {
      const info = await getAppInfo();
      if (!info || !info.version) return;
      const base = window.APLACA_API_BASE || '';
      const response = await fetch(`${base}/api/app/version`, {
        headers: { Accept: 'application/json', 'X-APlaca-Client': 'native' },
        credentials: 'include',
      });
      if (!response.ok) return;
      const payload = await response.json();
      const remote = payload && payload.android;
      if (!remote || !isNewerVersion(remote, info)) return;
      let dismissed = null;
      try { dismissed = localStorage.getItem(UPDATE_DISMISSED_KEY); } catch (error) {}
      if (dismissed && dismissed === String(remote.versionCode || remote.versionName)) return;
      showUpdateBanner(remote);
    } catch (error) {
      // Sem rede ou sem endpoint de versões: tenta novamente mais tarde.
    } finally {
      updateCheckInFlight = false;
    }
  };

  const initNative = () => {
    applyAndroidBars();
    if (isAndroid) {
      setTimeout(checkForAndroidUpdate, 1200);
      setInterval(checkForAndroidUpdate, UPDATE_CHECK_INTERVAL);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForAndroidUpdate();
      });
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNative, { once: true });
  } else {
    initNative();
  }
  window.addEventListener('load', applyAndroidBars, { once: true });
})();
