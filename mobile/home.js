const resetToken = new URLSearchParams(location.search).get('reset');
if (resetToken) location.replace(`/entregar.html?reset=${encodeURIComponent(resetToken)}`);

const productList = document.querySelector('#products');
const money = new Intl.NumberFormat('pt-AO', { maximumFractionDigits: 0 });
const mobileQuery = window.matchMedia('(max-width: 720px)');
let homeProducts = [];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
async function request(url, options = {}) {
  const { timeoutMs = 20000, ...fetchOptions } = options;
  const target = window.APLACA_API_BASE && url.startsWith('/api/') ? `${window.APLACA_API_BASE}${url}` : url;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let response;
    try {
      response = await fetch(target, {
        credentials: 'include',
        ...fetchOptions,
        signal: controller.signal,
        headers: {
          ...(fetchOptions.body ? { 'Content-Type': 'application/json' } : {}),
          ...(window.APLACA_NATIVE ? { 'X-APlaca-Client': 'native' } : {}),
          ...fetchOptions.headers,
        },
      });
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error('O pedido demorou demasiado. Tenta novamente.');
      throw new Error('Não foi possível ligar ao servidor. Verifica a tua ligação à Internet.');
    }
    let text;
    try { text = await response.text(); }
    catch (error) {
      if (error?.name === 'AbortError') throw new Error('O pedido demorou demasiado. Tenta novamente.');
      throw new Error('A ligação foi interrompida. Tenta novamente.');
    }
    let result = {};
    if (text) {
      try { result = JSON.parse(text); }
      catch {
        if (response.ok) throw new Error('O servidor devolveu uma resposta inválida. Tenta novamente.');
        result = { error: `Não foi possível concluir o pedido (erro ${response.status}).` };
      }
    }
    if (!response.ok && !result.error) result.error = `Não foi possível concluir o pedido (erro ${response.status}).`;
    return { response, result };
  } finally {
    clearTimeout(timer);
  }
}
function formatPromoText(text) {
  return `<span class="promo-slide-promo-text">${escapeHtml(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</span>`;
}
async function loadPromoSettings() {
  try {
    const { response, result } = await request('/api/settings');
    const slide = document.querySelector('#promo-slide-promo');
    if (response.ok && slide && result.promoText) slide.innerHTML = formatPromoText(result.promoText);
  } catch {}
}
const promoBar = document.querySelector('#promo-bar');
const promoSlides = document.querySelector('#promo-slides');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let promoIndex = 0;
let promoTimer = null;
let promoPaused = false;
let promoLeaveTimer = null;
function setPromoSlide(index) {
  if (!promoSlides) return;
  const slides = [...promoSlides.children];
  if (!slides.length) return;
  const previous = slides[promoIndex];
  promoIndex = (index + slides.length) % slides.length;
  const current = slides[promoIndex];
  clearTimeout(promoLeaveTimer);
  slides.forEach((slide) => {
    if (slide === current) { slide.classList.remove('leaving'); slide.classList.add('active'); }
    else if (slide === previous && previous.classList.contains('active')) { slide.classList.remove('active'); slide.classList.add('leaving'); }
    else { slide.classList.remove('active', 'leaving'); }
  });
  promoLeaveTimer = setTimeout(() => slides.forEach((slide) => slide.classList.remove('leaving')), 520);
}
function startPromoRotation() {
  clearInterval(promoTimer);
  if (!promoSlides || reduceMotion || promoSlides.children.length < 2) return;
  promoTimer = setInterval(() => { if (!promoPaused) setPromoSlide(promoIndex + 1); }, 4000);
}
if (promoBar && promoSlides) {
  promoBar.addEventListener('pointerenter', () => { promoPaused = true; });
  promoBar.addEventListener('pointerleave', () => { promoPaused = false; });
  promoBar.addEventListener('focusin', () => { promoPaused = true; });
  promoBar.addEventListener('focusout', () => { promoPaused = false; });
  promoSlides.addEventListener('click', (event) => {
    const slide = event.target.closest('[data-promo-product]');
    if (!slide) return;
    const card = document.querySelector(`.product-card[data-product-id="${CSS.escape(slide.dataset.promoProduct)}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('promo-highlight');
    setTimeout(() => card.classList.remove('promo-highlight'), 1800);
  });
}
function renderPromo(products) {
  if (!promoSlides) return;
  const items = (products || []).filter((product) => product.featured && productImages(product).length).slice(0, 8);
  if (!items.length) return;
  promoSlides.querySelectorAll('.promo-slide-product').forEach((slide) => slide.remove());
  for (const product of items) {
    const slide = document.createElement('button');
    slide.type = 'button';
    slide.className = 'promo-slide promo-slide-product';
    slide.dataset.promoProduct = product.id;
    slide.innerHTML = `<img class="promo-thumb" src="${escapeHtml(productImages(product)[0])}" alt=""><span class="promo-tag">Em destaque</span><span class="promo-title">${escapeHtml(product.title)}</span><span class="promo-meta">${money.format(product.price)} Kz</span><span class="promo-location">${escapeHtml(product.location)}</span>`;
    promoSlides.appendChild(slide);
  }
  setPromoSlide(0);
  startPromoRotation();
}
function productImages(product) {
  if (Array.isArray(product.images) && product.images.length) return product.images.filter(Boolean);
  return product.image ? [product.image] : [];
}
function galleryHtml(product) {
  const images = productImages(product);
  if (!images.length) return '';
  const thumbs = images.length > 1
    ? images.map((src, index) => `<button type="button" class="gallery-thumb${index === 0 ? ' active' : ''}" data-gallery-thumb data-src="${escapeHtml(src)}" aria-label="Fotografia ${index + 1}"><img src="${escapeHtml(src)}" alt="" loading="lazy"></button>`).join('')
    : '';
  return `<div class="product-gallery"><img class="product-photo" data-gallery-main src="${escapeHtml(images[0])}" alt="${escapeHtml(product.title)}" loading="lazy">${images.length > 1 ? `<span class="photo-count">${images.length} fotos</span>` : ''}<div class="gallery-thumbs"${thumbs ? '' : ' aria-hidden="true"'}>${thumbs}</div></div>`;
}
function renderProducts(products) {
  if (!products.length) {
    productList.innerHTML = '<div class="empty">Ainda não há produtos publicados. Sê o primeiro a enviar um produto!</div>';
    return;
  }
  productList.innerHTML = products.map((product) => `<article class="product-card" data-product-id="${escapeHtml(product.id)}">${galleryHtml(product)}<p class="eyebrow">${escapeHtml(product.location)}</p><h3>${escapeHtml(product.title)}</h3><p class="muted">${escapeHtml(product.description || 'Fala connosco para saber mais.')}</p><span class="price">${money.format(product.price)} Kz</span><button class="button" data-interest="${escapeHtml(product.id)}">Tenho interesse</button></article>`).join('');
}
function errorBlock(message) {
  return `<div class="empty">${escapeHtml(message)} <button type="button" class="secondary-button" data-retry-products>Tentar novamente</button></div>`;
}
async function loadProducts() {
  productList.innerHTML = '<p class="muted">A carregar produtos...</p>';
  try {
    const { response, result: products } = await request('/api/products');
    if (!response.ok || !Array.isArray(products)) { productList.innerHTML = errorBlock(result.error || 'Não foi possível carregar os produtos.'); return; }
    homeProducts = products;
    renderProducts(products);
    renderPromo(products);
  } catch (error) {
    productList.innerHTML = errorBlock(error.message || 'Não foi possível carregar os produtos.');
  }
}
const pendingInterests = new Set();
async function sendInterest(productId, button) {
  if (!productId || pendingInterests.has(productId)) return;
  pendingInterests.add(productId);
  const label = button?.textContent;
  if (button) { button.disabled = true; button.textContent = 'A enviar...'; }
  try {
    const { response, result } = await request('/api/interests', { method: 'POST', body: JSON.stringify({ productId }) });
    if (response.status === 401) { window.alert('Inicia sessão para demonstrares interesse.'); return; }
    window.alert(result.message || result.error || 'Não foi possível enviar o interesse.');
  } catch (error) {
    window.alert(error.message || 'Não foi possível enviar o interesse. Tenta novamente.');
  } finally {
    pendingInterests.delete(productId);
    if (button) { button.disabled = false; button.textContent = label || 'Tenho interesse'; }
  }
}
const productModal = document.createElement('div');
productModal.className = 'product-modal hidden';
productModal.innerHTML = '<div class="product-modal-panel" role="dialog" aria-modal="true" aria-labelledby="product-modal-title"><button type="button" class="product-modal-close" aria-label="Fechar">×</button><div class="product-modal-gallery"></div><div class="product-modal-body"><p class="eyebrow"></p><h3 id="product-modal-title"></h3><p class="product-modal-desc muted"></p><span class="price"></span><button class="button" type="button" data-interest>Tenho interesse</button></div></div>';
document.body.appendChild(productModal);
const modalGallery = productModal.querySelector('.product-modal-gallery');
let modalProductId = null;
function openProductModal(product) {
  if (!product) return;
  modalProductId = product.id;
  modalGallery.innerHTML = galleryHtml(product);
  productModal.querySelector('.product-modal-body .eyebrow').textContent = product.location || '';
  productModal.querySelector('#product-modal-title').textContent = product.title || '';
  productModal.querySelector('.product-modal-desc').textContent = product.description || 'Fala connosco para saber mais.';
  productModal.querySelector('.product-modal-body .price').textContent = `${money.format(product.price)} Kz`;
  productModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}
function closeProductModal() {
  productModal.classList.add('hidden');
  modalProductId = null;
  if (lightbox.classList.contains('hidden')) document.body.style.overflow = '';
}
productModal.addEventListener('click', async (event) => {
  if (event.target === productModal || event.target.closest('.product-modal-close')) { closeProductModal(); return; }
  const thumb = event.target.closest('[data-gallery-thumb]');
  if (thumb) {
    const gallery = thumb.closest('.product-gallery');
    const main = gallery?.querySelector('[data-gallery-main]');
    if (!main) return;
    main.src = thumb.dataset.src;
    gallery.querySelectorAll('[data-gallery-thumb]').forEach((item) => item.classList.toggle('active', item === thumb));
    return;
  }
  const interest = event.target.closest('[data-interest]');
  if (interest && modalProductId) await sendInterest(modalProductId, interest);
});
productList.addEventListener('click', async (event) => {
  if (event.target.closest('[data-retry-products]')) { await loadProducts(); return; }
  const thumb = event.target.closest('[data-gallery-thumb]');
  if (thumb) {
    const gallery = thumb.closest('.product-gallery');
    const main = gallery?.querySelector('[data-gallery-main]');
    if (!main) return;
    main.src = thumb.dataset.src;
    gallery.querySelectorAll('[data-gallery-thumb]').forEach((item) => item.classList.toggle('active', item === thumb));
    return;
  }
  const button = event.target.closest('[data-interest]');
  if (button) { await sendInterest(button.dataset.interest, button); return; }
  if (!mobileQuery.matches) return;
  const card = event.target.closest('.product-card');
  if (!card) return;
  event.stopPropagation();
  openProductModal(homeProducts.find((product) => product.id === card.dataset.productId));
});

const lightbox = document.createElement('div');
lightbox.className = 'lightbox hidden';
lightbox.innerHTML = '<button type="button" class="lightbox-close" aria-label="Fechar">×</button><button type="button" class="lightbox-nav prev hidden" aria-label="Fotografia anterior">‹</button><img class="lightbox-img" alt=""><button type="button" class="lightbox-nav next hidden" aria-label="Fotografia seguinte">›</button><span class="lightbox-count"></span><p class="lightbox-hint">Roda para ampliar · arrasta para mover</p>';
document.body.appendChild(lightbox);
const lightboxImg = lightbox.querySelector('.lightbox-img');
const lightboxPrev = lightbox.querySelector('.lightbox-nav.prev');
const lightboxNext = lightbox.querySelector('.lightbox-nav.next');
const lightboxCount = lightbox.querySelector('.lightbox-count');
let lightboxImages = [];
let lightboxIndex = 0;
let lightboxScale = 1;
let lightboxOffset = { x: 0, y: 0 };
let lightboxDrag = null;
let lightboxStart = null;
function normalizeSrc(value) {
  try { return new URL(value, location.href).href; } catch { return value; }
}
function lightboxTransform() {
  lightboxImg.style.transform = `translate(${lightboxOffset.x}px, ${lightboxOffset.y}px) scale(${lightboxScale})`;
}
function lightboxReset() {
  lightboxScale = 1;
  lightboxOffset = { x: 0, y: 0 };
  lightboxDrag = null;
  lightboxImg.classList.remove('zoomed');
  lightboxTransform();
}
function renderLightboxImage() {
  const src = lightboxImages[lightboxIndex];
  if (!src) return;
  lightboxImg.src = src;
  lightboxReset();
  const multiple = lightboxImages.length > 1;
  lightboxPrev.classList.toggle('hidden', !multiple);
  lightboxNext.classList.toggle('hidden', !multiple);
  lightboxCount.textContent = multiple ? `${lightboxIndex + 1} / ${lightboxImages.length}` : '';
}
function lightboxStep(delta) {
  if (lightboxImages.length < 2) return;
  lightboxIndex = (lightboxIndex + delta + lightboxImages.length) % lightboxImages.length;
  renderLightboxImage();
}
function openLightbox(images, index = 0, alt = '') {
  const list = (Array.isArray(images) ? images : [images]).filter(Boolean);
  if (!list.length) return;
  lightboxImages = list;
  lightboxIndex = Math.min(Math.max(0, index), list.length - 1);
  lightboxImg.alt = alt;
  renderLightboxImage();
  lightbox.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}
function closeLightbox() {
  lightbox.classList.add('hidden');
  lightboxImg.removeAttribute('src');
  document.body.style.overflow = productModal.classList.contains('hidden') ? '' : 'hidden';
  lightboxReset();
}
function setLightboxScale(next) {
  lightboxScale = Math.min(4, Math.max(1, next));
  if (lightboxScale === 1) lightboxOffset = { x: 0, y: 0 };
  lightboxImg.classList.toggle('zoomed', lightboxScale > 1);
  lightboxTransform();
}
lightbox.addEventListener('click', (event) => { if (event.target === lightbox) closeLightbox(); });
lightbox.querySelector('.lightbox-close').addEventListener('click', closeLightbox);
lightboxPrev.addEventListener('click', () => lightboxStep(-1));
lightboxNext.addEventListener('click', () => lightboxStep(1));
lightboxImg.addEventListener('wheel', (event) => {
  event.preventDefault();
  setLightboxScale(lightboxScale + (event.deltaY < 0 ? 0.25 : -0.25));
}, { passive: false });
lightboxImg.addEventListener('dblclick', () => setLightboxScale(lightboxScale > 1 ? 1 : 2));
lightboxImg.addEventListener('pointerdown', (event) => {
  lightboxStart = { x: event.clientX, y: event.clientY };
  if (lightboxScale <= 1) return;
  lightboxDrag = { x: event.clientX, y: event.clientY, offsetX: lightboxOffset.x, offsetY: lightboxOffset.y };
  lightboxImg.setPointerCapture(event.pointerId);
});
lightboxImg.addEventListener('pointermove', (event) => {
  if (!lightboxDrag) return;
  lightboxOffset = { x: lightboxDrag.offsetX + (event.clientX - lightboxDrag.x), y: lightboxDrag.offsetY + (event.clientY - lightboxDrag.y) };
  lightboxTransform();
});
lightboxImg.addEventListener('pointerup', (event) => {
  if (lightboxScale <= 1 && lightboxStart) {
    const dx = event.clientX - lightboxStart.x;
    const dy = event.clientY - lightboxStart.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) lightboxStep(dx < 0 ? 1 : -1);
  }
  lightboxStart = null;
  lightboxDrag = null;
  if (lightboxImg.hasPointerCapture(event.pointerId)) lightboxImg.releasePointerCapture(event.pointerId);
});
document.addEventListener('keydown', (event) => {
  if (lightbox.classList.contains('hidden')) {
    if (event.key === 'Escape' && !productModal.classList.contains('hidden')) closeProductModal();
    return;
  }
  if (event.key === 'Escape') closeLightbox();
  else if (event.key === 'ArrowLeft') lightboxStep(-1);
  else if (event.key === 'ArrowRight') lightboxStep(1);
});
document.addEventListener('click', (event) => {
  if (event.target.closest('[data-gallery-thumb], .lightbox')) return;
  const image = event.target.closest('.product-photo');
  if (!image) return;
  const current = normalizeSrc(image.currentSrc || image.src);
  const gallery = image.closest('.product-gallery');
  if (!gallery) { openLightbox([current], 0, image.alt); return; }
  const thumbs = [...gallery.querySelectorAll('[data-gallery-thumb]')].map((thumb) => thumb.dataset.src);
  const index = thumbs.findIndex((src) => normalizeSrc(src) === current);
  openLightbox(thumbs.length ? thumbs : [current], index < 0 ? 0 : index, image.alt);
});

for (const link of document.querySelectorAll('a[href="#feed"]')) {
  link.addEventListener('click', (event) => {
    if (!mobileQuery.matches) return;
    event.preventDefault();
    const feed = document.querySelector('#feed');
    if (!feed) return;
    const rect = feed.getBoundingClientRect();
    const headerHeight = (promoBar?.offsetHeight || 0) + (document.querySelector('.topbar')?.offsetHeight || 0);
    const margin = 12;
    const available = window.innerHeight - headerHeight;
    const centered = window.scrollY + rect.top - headerHeight - Math.max(margin, (available - rect.height) / 2);
    const top = rect.height > available - margin * 2 ? window.scrollY + rect.top - headerHeight - margin : Math.max(0, centered);
    window.scrollTo({ top, behavior: 'smooth' });
    history.replaceState(null, '', '#feed');
  });
}
async function loadSessionLink() {
  try {
    const { response, result } = await request('/api/auth/me');
    const link = document.querySelector('#login-link');
    if (!response.ok || !link) return;
    const label = link.querySelector('span');
    if (label) label.textContent = 'Conta';
    link.setAttribute('aria-label', `Conta de ${result.user.name}`);
    link.title = `Conta de ${result.user.name}`;
  } catch {}
}
loadPromoSettings().catch(() => {});
loadProducts().catch(() => {});
loadSessionLink().catch(() => {});
