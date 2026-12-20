(() => {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (standalone) return;
  const STORAGE_KEY = 'aplaca-install-dismissed-until';
  const dismissedUntil = Number(localStorage.getItem(STORAGE_KEY) || 0);
  if (dismissedUntil > Date.now()) return;

  let deferredPrompt = null;
  let banner = null;

  function hide() {
    if (banner) { banner.remove(); banner = null; }
  }

  function dismiss() {
    localStorage.setItem(STORAGE_KEY, String(Date.now() + 7 * 24 * 60 * 60 * 1000));
    hide();
  }

  function show({ text, action, onAction }) {
    if (banner) return;
    banner = document.createElement('div');
    banner.className = 'install-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'Instalar APlaca');
    const icon = document.createElement('img');
    icon.src = '/icon-192.png';
    icon.alt = '';
    icon.className = 'install-banner-icon';
    const copy = document.createElement('p');
    copy.className = 'install-banner-text';
    copy.textContent = text;
    banner.append(icon, copy);
    if (action && onAction) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'install-banner-button';
      btn.textContent = action;
      btn.addEventListener('click', onAction);
      banner.append(btn);
    }
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'install-banner-close';
    close.setAttribute('aria-label', 'Fechar');
    close.textContent = '×';
    close.addEventListener('click', dismiss);
    banner.append(close);
    document.body.append(banner);
  }

  const isMobile = window.matchMedia('(max-width: 720px)').matches;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    if (!isMobile) return;
    show({
      text: 'Instala a APlaca no teu telemóvel',
      action: 'Instalar',
      onAction: async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; } catch {}
        deferredPrompt = null;
        hide();
      },
    });
  });

  window.addEventListener('appinstalled', () => {
    hide();
    localStorage.setItem(STORAGE_KEY, String(Date.now() + 365 * 24 * 60 * 60 * 1000));
  });

  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
  if (isIOS && isSafari) {
    setTimeout(() => {
      show({ text: 'Instala a APlaca: toca em Partilhar e em "Adicionar ao ecrã principal".' });
    }, 2500);
  }
})();
