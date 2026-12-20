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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyAndroidBars, { once: true });
  } else {
    applyAndroidBars();
  }
  window.addEventListener('load', applyAndroidBars, { once: true });
})();
