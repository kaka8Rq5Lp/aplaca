const productList = document.querySelector('#products');
const publishForm = document.querySelector('#publish-form');
const publishMessage = document.querySelector('#publish-message');
const money = new Intl.NumberFormat('pt-AO', { maximumFractionDigits: 0 });
let currentUser = null;
let pendingEntregar = false;
const imageInput = publishForm.elements.image;
const imagePreview = document.querySelector('#image-preview');
const imageCount = document.querySelector('#image-count');
const maxProductImages = 8;
let publishImages = [];
let imagePreparing = false;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
async function request(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  const result = await response.json();
  return { response, result };
}
function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Não foi possível ler a fotografia.'));
    reader.readAsDataURL(file);
  });
}
function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Não foi possível abrir a fotografia.'));
    image.src = source;
  });
}
async function prepareImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('Escolhe um ficheiro de imagem válido.');
  if (file.size > 12 * 1024 * 1024) throw new Error('A fotografia é demasiado grande (máximo 12 MB).');
  const image = await loadImage(await readAsDataUrl(file));
  const maxSide = 1400;
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  let quality = 0.82;
  let output = canvas.toDataURL('image/jpeg', quality);
  while (output.length > 650_000 && quality > 0.4) {
    quality -= 0.1;
    output = canvas.toDataURL('image/jpeg', quality);
  }
  return output;
}
async function prepareImages(files) {
  if (!files.length) return [];
  if (files.length > maxProductImages) throw new Error(`Podes adicionar no máximo ${maxProductImages} fotografias.`);
  const images = [];
  for (const [index, file] of files.entries()) {
    if (files.length > 1) publishMessage.textContent = `A preparar fotografias (${index + 1}/${files.length})...`;
    images.push(await prepareImage(file));
  }
  return images;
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
function showAuthForm(id) {
  document.querySelectorAll('#auth-forms form').forEach((form) => form.classList.toggle('hidden', form.id !== id));
  const forgot = document.querySelector('#forgot-form');
  if (forgot && id !== 'forgot-form') {
    const step = forgot.querySelector('#forgot-code-step');
    forgot.reset(); step.classList.add('hidden');
    for (const field of step.querySelectorAll('input')) field.disabled = true;
  }
}
function statusName(status) {
  return ({ submetido: 'À revisão', em_revisao: 'Em revisão', publicado: 'Publicado', reservado: 'Em negociação', vendido: 'Vendido', suspenso: 'Suspenso' })[status] || status;
}
const publishedStatuses = ['publicado', 'reservado', 'vendido', 'suspenso'];
async function loadProfile() {
  const { response, result } = await request('/api/me/products');
  const target = document.querySelector('#my-products');
  if (!response.ok) { target.innerHTML = '<p class="muted">Não foi possível carregar os teus produtos.</p>'; return; }
  if (!result.length) { target.innerHTML = '<p class="muted">Ainda não entregaste produtos à Placa.</p>'; return; }
  target.innerHTML = result.map((product) => {
    const images = productImages(product);
    const cover = images[0];
    const published = publishedStatuses.includes(product.status);
    const thumbs = images.map((src, index) => `<div class="my-image"><img src="${escapeHtml(src)}" alt="Fotografia ${index + 1}"><button type="button" class="my-image-remove" data-remove-my-image="${escapeHtml(product.id)}" data-image-index="${index}" data-published="${published}" aria-label="Remover fotografia ${index + 1}">×</button></div>`).join('');
    const hasMany = images.length > 1;
    return `<article class="my-product"><div class="my-product-row"><div class="my-product-info">${cover ? `<img class="my-product-photo" src="${escapeHtml(cover)}" alt="">` : ''}<strong>${escapeHtml(product.title)} · ${money.format(product.price)} Kz</strong></div><div class="my-product-actions"><span class="status-pill">${escapeHtml(statusName(product.status))}</span>${hasMany ? `<button type="button" class="my-photos-toggle" data-toggle-my-images aria-expanded="false">Gerir fotos (${images.length})</button>` : ''}</div></div><div class="my-images hidden">${thumbs}</div><p class="my-product-message" role="status"></p></article>`;
  }).join('');
}
document.querySelector('#my-products').addEventListener('click', (event) => {
  const toggle = event.target.closest('[data-toggle-my-images]');
  if (!toggle) return;
  const list = toggle.closest('.my-product')?.querySelector('.my-images');
  if (!list) return;
  const collapsed = list.classList.toggle('hidden');
  toggle.setAttribute('aria-expanded', String(!collapsed));
  toggle.textContent = collapsed ? `Gerir fotos (${list.children.length})` : 'Ocultar fotos';
});
document.querySelector('#my-products').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-remove-my-image]');
  if (!button) return;
  const productId = button.dataset.removeMyImage;
  const imageIndex = button.dataset.imageIndex;
  const published = button.dataset.published === 'true';
  const message = button.closest('.my-product')?.querySelector('.my-product-message');
  if (published) {
    if (!window.confirm('Este produto já foi publicado. Queres enviar um pedido à equipa APlaca para remover esta fotografia?')) return;
    const { response, result } = await request(`/api/me/products/${encodeURIComponent(productId)}/images/${imageIndex}/removal-request`, { method: 'POST' });
    if (!response.ok) { if (message) message.textContent = result.error || 'Não foi possível enviar o pedido.'; return; }
    if (message) message.textContent = result.message || 'Pedido de remoção enviado à equipa APlaca.';
    button.disabled = true; button.textContent = '…';
    return;
  }
  if (!window.confirm('Remover esta fotografia?')) return;
  const { response, result } = await request(`/api/me/products/${encodeURIComponent(productId)}/images/${imageIndex}`, { method: 'DELETE' });
  if (!response.ok) { if (message) message.textContent = result.error || 'Não foi possível remover.'; return; }
  await loadProfile();
});
function showUserPanel(panel) {
  document.querySelector('#account').classList.toggle('hidden', panel !== 'profile');
  document.querySelector('#publicar').classList.toggle('hidden', panel !== 'publish');
  document.querySelector('.catalog').classList.toggle('hidden', panel !== 'buy');
  resetLead();
  document.querySelectorAll('#user-menu [data-panel]').forEach((button) => button.classList.toggle('active', button.dataset.panel === panel));
}
async function setUser(user) {
  currentUser = user;
  const isCustomer = user?.role === 'user';
  const isAdmin = user?.role === 'admin';
  const loggedIn = Boolean(user);
  document.querySelector('#auth-forms').classList.toggle('hidden', loggedIn);
  document.querySelector('#signed-out-copy').classList.toggle('hidden', loggedIn);
  document.querySelector('#profile-view').classList.toggle('hidden', !isCustomer);
  document.querySelector('#admin-account-view').classList.toggle('hidden', !isAdmin);
  document.querySelector('#publish-form').classList.toggle('hidden', !isCustomer);
  document.querySelector('#publish-lock').classList.toggle('hidden', isCustomer);
  document.querySelector('#publish-lock').textContent = isAdmin
    ? 'Esta é uma conta de administrador. Usa uma conta de utilizador para publicar um produto.'
    : 'Inicia sessão ou cria uma conta para entregar um produto à Placa.';
  document.querySelector('#user-menu').classList.toggle('hidden', !isCustomer);
  document.querySelector('#inicio').classList.toggle('hidden', loggedIn);
  document.querySelector('#account').classList.remove('hidden');
  document.querySelector('#account').classList.toggle('single', loggedIn);
  if (isCustomer) {
    document.querySelector('#profile-name').textContent = user.name;
    document.querySelector('#profile-contact').textContent = `${user.phone} · ${user.email}`;
    await loadProfile();
    if (pendingEntregar) {
      pendingEntregar = false;
      showUserPanel('publish');
      setTimeout(() => {
        document.querySelector('#publicar').scrollIntoView({ behavior: 'smooth', block: 'start' });
        history.replaceState(null, '', '#publicar');
        document.querySelector('#publish-form input[name="title"]')?.focus({ preventScroll: true });
      }, 150);
    } else {
      showUserPanel('profile');
    }
  } else {
    document.querySelector('#publicar').classList.add('hidden');
    document.querySelector('.catalog').classList.toggle('hidden', isAdmin);
    resetLead();
  }
  if (isAdmin) document.querySelector('#admin-account-name').textContent = user.name;
}
async function checkSession() {
  const { response, result } = await request('/api/auth/me');
  await setUser(response.ok ? result.user : null);
  if (!response.ok) showAuthForm('login-form');
}

for (const button of document.querySelectorAll('[data-show]')) button.addEventListener('click', () => showAuthForm(button.dataset.show));
for (const button of document.querySelectorAll('#user-menu [data-panel]')) button.addEventListener('click', () => { showUserPanel(button.dataset.panel); window.scrollTo({ top: 0, behavior: 'smooth' }); });
for (const [formId, endpoint] of [['register-form', '/api/auth/register'], ['login-form', '/api/auth/login']]) {
  document.querySelector(`#${formId}`).addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const message = form.querySelector('[data-message]');
    const values = Object.fromEntries(new FormData(form));
    const payload = formId === 'login-form' ? { identifier: values.identifier, password: values.password } : values;
    const { response, result } = await request(endpoint, { method: 'POST', body: JSON.stringify(payload) });
    if (!response.ok) { message.textContent = result.error || 'Não foi possível entrar.'; return; }
    form.reset(); message.textContent = '';
    await setUser(result.user);
  });
}
document.querySelector('#forgot-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const message = form.querySelector('[data-message]');
  const step = form.querySelector('#forgot-code-step');
  const values = Object.fromEntries(new FormData(form));
  if (!step.classList.contains('hidden')) {
    if (values.password !== values.confirm) { message.textContent = 'As palavras-passe não coincidem.'; return; }
    const { response, result } = await request('/api/auth/reset-code', { method: 'POST', body: JSON.stringify({ identifier: values.identifier, code: values.code, password: values.password }) });
    message.textContent = result.message || result.error;
    if (response.ok) {
      form.reset(); step.classList.add('hidden');
      for (const field of step.querySelectorAll('input')) field.disabled = true;
      setTimeout(() => showAuthForm('login-form'), 1500);
    }
    return;
  }
  for (const field of step.querySelectorAll('input')) field.disabled = true;
  const { response, result } = await request('/api/auth/forgot', { method: 'POST', body: JSON.stringify({ identifier: values.identifier }) });
  message.textContent = result.message || result.error;
  if (response.ok) {
    step.classList.remove('hidden');
    for (const field of step.querySelectorAll('input')) field.disabled = false;
    form.querySelector('input[name="code"]')?.focus();
  }
});
document.querySelector('#reset-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const token = new URLSearchParams(location.search).get('reset');
  const values = Object.fromEntries(new FormData(form));
  const { response, result } = await request('/api/auth/reset', { method: 'POST', body: JSON.stringify({ token, password: values.password }) });
  const message = form.querySelector('[data-message]'); message.textContent = result.message || result.error;
  if (response.ok) { history.replaceState({}, '', '/'); setTimeout(() => showAuthForm('login-form'), 1200); }
});
document.querySelector('#logout-button').addEventListener('click', async () => {
  await request('/api/auth/logout', { method: 'POST' });
  await setUser(null); showAuthForm('login-form');
});
document.querySelector('#admin-account-logout').addEventListener('click', async () => {
  await request('/api/auth/logout', { method: 'POST' });
  await setUser(null); showAuthForm('login-form');
});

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
function formatPromoText(text) {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}
async function loadPromoSettings() {
  try {
    const { response, result } = await request('/api/settings');
    const slide = document.querySelector('#promo-slide-promo');
    if (response.ok && slide && result.promoText) slide.innerHTML = formatPromoText(result.promoText);
  } catch {}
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
async function loadProducts() {
  const { response, result: products } = await request('/api/products');
  if (!response.ok) throw new Error('Feed indisponível');
  if (!products.length) { productList.innerHTML = '<div class="empty">Ainda não há produtos publicados. Sê o primeiro a enviar um produto!</div>'; return; }
  renderPromo(products);
  productList.innerHTML = products.map((product) => `<article class="product-card" data-product-id="${escapeHtml(product.id)}">${galleryHtml(product)}<p class="eyebrow">${escapeHtml(product.location)}</p><h3>${escapeHtml(product.title)}</h3><p class="muted">${escapeHtml(product.description || 'Fala connosco para saber mais.')}</p><span class="price">${money.format(product.price)} Kz</span><button class="button" data-interest="${escapeHtml(product.id)}">Tenho interesse</button></article>`).join('');
}
productList.addEventListener('click', (event) => {
  const thumb = event.target.closest('[data-gallery-thumb]');
  if (!thumb) return;
  const gallery = thumb.closest('.product-gallery');
  const main = gallery?.querySelector('[data-gallery-main]');
  if (!main) return;
  main.src = thumb.dataset.src;
  gallery.querySelectorAll('[data-gallery-thumb]').forEach((item) => item.classList.toggle('active', item === thumb));
});
productList.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-interest]');
  if (!button) return;
  const { response, result } = await request('/api/interests', { method: 'POST', body: JSON.stringify({ productId: button.dataset.interest }) });
  if (response.status === 401) { window.alert('Inicia sessão para demonstrares interesse.'); document.querySelector('#account').scrollIntoView({ behavior: 'smooth' }); return; }
  window.alert(result.message || result.error);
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
  if (event.target.closest('.my-image-remove, .preview-remove, [data-gallery-thumb], .lightbox')) return;
  const image = event.target.closest('.product-photo, .my-product-photo, .my-image img');
  if (!image) return;
  const current = normalizeSrc(image.currentSrc || image.src);
  const gallery = image.closest('.product-gallery');
  if (gallery) {
    const thumbs = [...gallery.querySelectorAll('[data-gallery-thumb]')].map((thumb) => thumb.dataset.src);
    const index = thumbs.findIndex((src) => normalizeSrc(src) === current);
    openLightbox(thumbs.length ? thumbs : [current], index < 0 ? 0 : index, image.alt);
    return;
  }
  const product = image.closest('.my-product');
  if (product) {
    const images = [...product.querySelectorAll('.my-images .my-image img')].map((img) => normalizeSrc(img.currentSrc || img.src));
    const index = image.classList.contains('my-product-photo') ? 0 : images.indexOf(current);
    openLightbox(images.length ? images : [current], index < 0 ? 0 : index, image.alt);
    return;
  }
  openLightbox([current], 0, image.alt);
});
function renderImagePreviews() {
  imageCount.textContent = `${publishImages.length}/${maxProductImages}`;
  if (!publishImages.length) { imagePreview.classList.add('hidden'); imagePreview.innerHTML = ''; return; }
  imagePreview.innerHTML = `<div class="preview-grid">${publishImages.map((src, index) => `<div class="preview-thumb"><img src="${src}" alt="Fotografia ${index + 1}"><span>${index === 0 ? 'Capa' : index + 1}</span><button type="button" class="preview-remove" data-remove-image="${index}" aria-label="Remover fotografia ${index + 1}">×</button></div>`).join('')}${publishImages.length < maxProductImages ? '<button type="button" class="preview-add" data-add-image aria-label="Adicionar fotografias">+</button>' : ''}</div>`;
  imagePreview.classList.remove('hidden');
}
imagePreview.addEventListener('click', (event) => {
  const remove = event.target.closest('[data-remove-image]');
  if (remove) {
    publishImages.splice(Number(remove.dataset.removeImage), 1);
    renderImagePreviews();
    return;
  }
  if (event.target.closest('[data-add-image]')) imageInput.click();
});
imageInput.addEventListener('change', async () => {
  const files = [...(imageInput.files || [])];
  imageInput.value = '';
  if (!files.length) return;
  const remaining = maxProductImages - publishImages.length;
  if (remaining <= 0) { publishMessage.textContent = `Já tens ${maxProductImages} fotografias neste cartão.`; return; }
  imagePreparing = true;
  publishMessage.textContent = files.length > 1 ? 'A preparar as fotografias...' : 'A preparar a fotografia...';
  try {
    const prepared = await prepareImages(files.slice(0, remaining));
    publishImages = [...publishImages, ...prepared];
    renderImagePreviews();
    publishMessage.textContent = files.length > remaining ? `Só cabem mais ${remaining} fotografias (máximo ${maxProductImages}).` : '';
  } catch (error) {
    publishMessage.textContent = error.message;
  } finally {
    imagePreparing = false;
  }
});
publishForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (imagePreparing) { publishMessage.textContent = 'A preparar as fotografias. Tenta novamente em instantes.'; return; }
  if (!publishImages.length) { publishMessage.textContent = 'Inclui pelo menos uma fotografia do produto antes de enviar.'; return; }
  const values = Object.fromEntries(new FormData(publishForm));
  delete values.image;
  values.image = publishImages[0];
  values.images = publishImages;
  const { response, result } = await request('/api/products', { method: 'POST', body: JSON.stringify(values) });
  if (!response.ok) { publishMessage.textContent = result.error || 'Não foi possível enviar.'; return; }
  publishForm.reset();
  publishImages = [];
  renderImagePreviews();
  publishMessage.textContent = 'Produto entregue à Placa. A equipa vai revê-lo antes de o publicar.';
  await loadProfile();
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
  const fields = Object.fromEntries(new FormData(leadForm));
  fields.consent = leadForm.elements.consent.checked;
  const message = document.querySelector('#lead-message');
  const { response, result } = await request('/api/leads', { method: 'POST', body: JSON.stringify(fields) });
  if (!response.ok) { message.textContent = result.error || 'Não foi possível enviar o pedido.'; return; }
  leadForm.reset();
  leadForm.elements.location.value = 'Luanda';
  applyLeadAttribution();
  message.textContent = result.message;
});

for (const link of document.querySelectorAll('a[href="#publicar"]')) {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    if (currentUser?.role === 'user') {
      showUserPanel('publish');
      document.querySelector('#publicar').scrollIntoView({ behavior: 'smooth', block: 'start' });
      history.replaceState(null, '', '#publicar');
      document.querySelector('#publish-form input[name="title"]')?.focus({ preventScroll: true });
      return;
    }
    pendingEntregar = !currentUser;
    document.querySelector('#account').scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', '#account');
    if (!currentUser) {
      showAuthForm('login-form');
      const loginMessage = document.querySelector('#login-form [data-message]');
      loginMessage.textContent = 'Inicia sessão ou cria conta para entregares produtos à Placa.';
      document.querySelector('#login-form input[name="identifier"]')?.focus({ preventScroll: true });
    }
  });
}

function enhancePasswordFields(scope = document) {
  for (const input of scope.querySelectorAll('input[type="password"]')) {
    if (input.dataset.passwordToggle) continue;
    input.dataset.passwordToggle = '1';
    const wrap = document.createElement('span');
    wrap.className = 'password-field';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'password-toggle';
    button.textContent = 'Ver';
    button.setAttribute('aria-label', 'Mostrar palavra-passe');
    button.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.textContent = show ? 'Ocultar' : 'Ver';
      button.setAttribute('aria-label', show ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe');
    });
    wrap.appendChild(button);
  }
}
enhancePasswordFields();

const resetToken = new URLSearchParams(location.search).get('reset');
Promise.all([checkSession(), loadProducts(), loadPromoSettings()]).then(async () => {
  if (resetToken) {
    await setUser(null);
    showAuthForm('reset-form');
  }
}).catch(() => { productList.innerHTML = '<div class="empty">Não foi possível carregar a Placa.</div>'; });
