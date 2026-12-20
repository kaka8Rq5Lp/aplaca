const productList = document.querySelector('#products');
const searchForm = document.querySelector('#search-form');
const searchInput = document.querySelector('#product-search');
const money = new Intl.NumberFormat('pt-AO', { maximumFractionDigits: 0 });
let allProducts = [];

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
function normalizeText(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
function productMatches(product, term) {
  if (!term) return true;
  const haystack = normalizeText([product.title, product.description, product.location].join(' '));
  return term.split(/\s+/).every((word) => haystack.includes(word));
}
function renderProducts(products) {
  if (!allProducts.length) {
    productList.innerHTML = '<div class="empty">Ainda não há produtos publicados. Sê o primeiro a enviar um produto!</div>';
    return;
  }
  if (!products.length) {
    productList.innerHTML = '<div class="empty">Nenhum produto encontrado.</div>';
    return;
  }
  productList.innerHTML = products.map((product) => `<article class="product-card" data-product-id="${escapeHtml(product.id)}">${galleryHtml(product)}<p class="eyebrow">${escapeHtml(product.location)}</p><h3>${escapeHtml(product.title)}</h3><p class="muted">${escapeHtml(product.description || 'Fala connosco para saber mais.')}</p><span class="price">${money.format(product.price)} Kz</span><button class="button" data-interest="${escapeHtml(product.id)}">Tenho interesse</button></article>`).join('');
}
function renderFiltered() {
  const term = normalizeText(searchInput.value);
  renderProducts(allProducts.filter((product) => productMatches(product, term)));
}
searchInput.addEventListener('input', renderFiltered);
searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  renderFiltered();
});
productList.addEventListener('click', (event) => {
  const thumb = event.target.closest('[data-gallery-thumb]');
  if (!thumb) return;
  const gallery = thumb.closest('.product-gallery');
  const main = gallery?.querySelector('[data-gallery-main]');
  if (!main) return;
  main.src = thumb.dataset.src;
  gallery.querySelectorAll('[data-gallery-thumb]').forEach((item) => item.classList.toggle('active', item === thumb));
});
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
productList.addEventListener('click', async (event) => {
  if (event.target.closest('[data-retry-products]')) { await loadProducts(); return; }
  const button = event.target.closest('[data-interest]');
  if (!button) return;
  await sendInterest(button.dataset.interest, button);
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
  document.body.style.overflow = '';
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
  if (lightbox.classList.contains('hidden')) return;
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
const leadForm = document.querySelector('#lead-form');
const leadSection = document.querySelector('#pedido');
const leadCard = document.querySelector('#lead-card');
function openLeadForm() {
  leadCard.classList.add('hidden');
  leadSection.classList.remove('hidden');
  leadSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  leadForm.elements.productNeed?.focus({ preventScroll: true });
}
function resetLead() {
  leadSection.classList.add('hidden');
  leadCard.classList.remove('hidden');
}
leadCard.addEventListener('click', openLeadForm);
leadCard.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openLeadForm(); }
});
document.querySelector('#lead-back').addEventListener('click', () => {
  resetLead();
  leadCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
function applyLeadAttribution() {
  const query = new URLSearchParams(location.search);
  leadForm.elements.keyword.value = query.get('keyword') || '';
  leadForm.elements.utmTerm.value = query.get('utm_term') || '';
  leadForm.elements.utmSource.value = query.get('utm_source') || '';
  leadForm.elements.utmCampaign.value = query.get('utm_campaign') || '';
}
applyLeadAttribution();
leadForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = leadForm.querySelector('button[type="submit"]');
  if (submit?.disabled) return;
  const fields = Object.fromEntries(new FormData(leadForm));
  fields.consent = leadForm.elements.consent.checked;
  const message = document.querySelector('#lead-message');
  message.textContent = '';
  if (submit) submit.disabled = true;
  try {
    const { response, result } = await request('/api/leads', { method: 'POST', body: JSON.stringify(fields) });
    if (!response.ok) { message.textContent = result.error || 'Não foi possível enviar o pedido.'; return; }
    leadForm.reset();
    applyLeadAttribution();
    message.textContent = result.message || 'Pedido recebido.';
  } catch (error) {
    message.textContent = error.message || 'Não foi possível enviar o pedido. Tenta novamente.';
  } finally {
    if (submit) submit.disabled = false;
  }
});

function errorBlock(message) {
  return `<div class="empty">${escapeHtml(message)} <button type="button" class="secondary-button" data-retry-products>Tentar novamente</button></div>`;
}
async function loadProducts() {
  productList.innerHTML = '<p class="muted">A carregar produtos...</p>';
  try {
    const { response, result: products } = await request('/api/products');
    if (!response.ok || !Array.isArray(products)) { productList.innerHTML = errorBlock(result.error || 'Não foi possível carregar os produtos.'); return; }
    allProducts = products;
    renderProducts(allProducts);
  } catch (error) {
    productList.innerHTML = errorBlock(error.message || 'Não foi possível carregar os produtos.');
  }
}
loadProducts().catch(() => {});
