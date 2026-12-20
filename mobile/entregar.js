const accountSection = document.querySelector('#account');
const publishSection = document.querySelector('#publicar');
const publishForm = document.querySelector('#publish-form');
const publishMessage = document.querySelector('#publish-message');
const imageInput = publishForm.elements.image;
const imagePreview = document.querySelector('#image-preview');
const imageCount = document.querySelector('#image-count');
const maxProductImages = 8;
let publishImages = [];
let imagePreparing = false;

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
function setFormBusy(form, busy) {
  for (const button of form.querySelectorAll('button[type="submit"], button:not([type])')) button.disabled = busy;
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
function showAuthForm(id) {
  document.querySelectorAll('#auth-forms form').forEach((form) => form.classList.toggle('hidden', form.id !== id));
  const forgot = document.querySelector('#forgot-form');
  if (forgot && id !== 'forgot-form') {
    const step = forgot.querySelector('#forgot-code-step');
    forgot.reset(); step.classList.add('hidden');
    for (const field of step.querySelectorAll('input')) field.disabled = true;
  }
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function productImages(product) {
  if (Array.isArray(product.images) && product.images.length) return product.images.filter(Boolean);
  return product.image ? [product.image] : [];
}
function statusName(status) {
  return ({ submetido: 'À revisão', em_revisao: 'Em revisão', publicado: 'Publicado', reservado: 'Em negociação', vendido: 'Vendido', suspenso: 'Suspenso' })[status] || status;
}
const publishedStatuses = ['publicado', 'reservado', 'vendido', 'suspenso'];
async function loadProfile() {
  const target = document.querySelector('#my-products');
  try {
    const { response, result } = await request('/api/me/products');
    if (!response.ok || !Array.isArray(result)) {
      target.innerHTML = `<p class="muted">${escapeHtml(result.error || 'Não foi possível carregar os teus produtos.')} <button type="button" class="secondary-button" data-retry-profile>Tentar novamente</button></p>`;
      return;
    }
    if (!result.length) { target.innerHTML = '<p class="muted">Ainda não entregaste produtos à Placa.</p>'; return; }
    target.innerHTML = result.map((product) => {
      const images = productImages(product);
      const cover = images[0];
      const published = publishedStatuses.includes(product.status);
      const thumbs = images.map((src, index) => `<div class="my-image"><img src="${escapeHtml(src)}" alt="Fotografia ${index + 1}"><button type="button" class="my-image-remove" data-remove-my-image="${escapeHtml(product.id)}" data-image-index="${index}" data-published="${published}" aria-label="Remover fotografia ${index + 1}">×</button></div>`).join('');
      const hasMany = images.length > 1;
      return `<article class="my-product"><div class="my-product-row"><div class="my-product-info">${cover ? `<img class="my-product-photo" src="${escapeHtml(cover)}" alt="">` : ''}<strong>${escapeHtml(product.title)} · ${new Intl.NumberFormat('pt-AO', { maximumFractionDigits: 0 }).format(product.price)} Kz</strong></div><div class="my-product-actions"><span class="status-pill">${escapeHtml(statusName(product.status))}</span>${hasMany ? `<button type="button" class="my-photos-toggle" data-toggle-my-images aria-expanded="false">Gerir fotos (${images.length})</button>` : ''}</div></div><div class="my-images hidden">${thumbs}</div><p class="my-product-message" role="status"></p></article>`;
    }).join('');
  } catch (error) {
    target.innerHTML = `<p class="muted">${escapeHtml(error.message || 'Não foi possível carregar os teus produtos.')} <button type="button" class="secondary-button" data-retry-profile>Tentar novamente</button></p>`;
  }
}
document.querySelector('#my-products').addEventListener('click', (event) => {
  if (event.target.closest('[data-retry-profile]')) { loadProfile(); return; }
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
  if (!button || button.disabled) return;
  const productId = button.dataset.removeMyImage;
  const imageIndex = button.dataset.imageIndex;
  const published = button.dataset.published === 'true';
  const message = button.closest('.my-product')?.querySelector('.my-product-message');
  if (published) {
    if (!window.confirm('Este produto já foi publicado. Queres enviar um pedido à equipa APlaca para remover esta fotografia?')) return;
    button.disabled = true;
    try {
      const { response, result } = await request(`/api/me/products/${encodeURIComponent(productId)}/images/${imageIndex}/removal-request`, { method: 'POST' });
      if (!response.ok) { if (message) message.textContent = result.error || 'Não foi possível enviar o pedido.'; button.disabled = false; return; }
      if (message) message.textContent = result.message || 'Pedido de remoção enviado à equipa APlaca.';
      button.textContent = '…';
    } catch (error) {
      if (message) message.textContent = error.message || 'Não foi possível enviar o pedido. Tenta novamente.';
      button.disabled = false;
    }
    return;
  }
  if (!window.confirm('Remover esta fotografia?')) return;
  button.disabled = true;
  try {
    const { response, result } = await request(`/api/me/products/${encodeURIComponent(productId)}/images/${imageIndex}`, { method: 'DELETE' });
    if (!response.ok) { if (message) message.textContent = result.error || 'Não foi possível remover.'; button.disabled = false; return; }
    await loadProfile();
  } catch (error) {
    if (message) message.textContent = error.message || 'Não foi possível remover. Tenta novamente.';
    button.disabled = false;
  }
});
async function setUser(user) {
  const isCustomer = user?.role === 'user';
  const isAdmin = user?.role === 'admin';
  const loggedIn = Boolean(user);
  accountSection.classList.remove('hidden');
  publishSection.classList.toggle('hidden', !isCustomer);
  document.querySelector('#auth-forms').classList.toggle('hidden', loggedIn);
  document.querySelector('#signed-out-copy').classList.toggle('hidden', loggedIn);
  document.querySelector('#profile-view').classList.toggle('hidden', !isCustomer);
  document.querySelector('#admin-account-view').classList.toggle('hidden', !isAdmin);
  if (!isCustomer) resetPublishDraft();
  if (isCustomer) {
    document.querySelector('#profile-name').textContent = user.name;
    document.querySelector('#profile-contact').textContent = `${user.phone} · ${user.email}`;
    await loadProfile();
  }
  if (isAdmin) document.querySelector('#admin-account-name').textContent = user.name;
}
async function logout() {
  try { await request('/api/auth/logout', { method: 'POST' }); } catch {}
  await setUser(null);
  showAuthForm('login-form');
}
document.querySelector('#logout-button').addEventListener('click', logout);
document.querySelector('#admin-account-logout').addEventListener('click', logout);
for (const button of document.querySelectorAll('[data-show]')) button.addEventListener('click', () => showAuthForm(button.dataset.show));
for (const [formId, endpoint] of [['register-form', '/api/auth/register'], ['login-form', '/api/auth/login']]) {
  document.querySelector(`#${formId}`).addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (form.dataset.busy === '1') return;
    const message = form.querySelector('[data-message]');
    const values = Object.fromEntries(new FormData(form));
    const payload = formId === 'login-form' ? { identifier: values.identifier, password: values.password } : values;
    form.dataset.busy = '1'; setFormBusy(form, true); message.textContent = '';
    try {
      const { response, result } = await request(endpoint, { method: 'POST', body: JSON.stringify(payload) });
      if (!response.ok) { message.textContent = result.error || 'Não foi possível entrar.'; return; }
      form.reset(); message.textContent = '';
      await setUser(result.user);
    } catch (error) {
      message.textContent = error.message || 'Não foi possível entrar. Tenta novamente.';
    } finally {
      delete form.dataset.busy; setFormBusy(form, false);
    }
  });
}
document.querySelector('#forgot-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (form.dataset.busy === '1') return;
  const message = form.querySelector('[data-message]');
  const step = form.querySelector('#forgot-code-step');
  const values = Object.fromEntries(new FormData(form));
  if (!step.classList.contains('hidden')) {
    if (values.password !== values.confirm) { message.textContent = 'As palavras-passe não coincidem.'; return; }
    form.dataset.busy = '1'; setFormBusy(form, true); message.textContent = '';
    try {
      const { response, result } = await request('/api/auth/reset-code', { method: 'POST', body: JSON.stringify({ identifier: values.identifier, code: values.code, password: values.password }) });
      message.textContent = result.message || result.error || 'Não foi possível redefinir a palavra-passe.';
      if (response.ok) {
        form.reset(); step.classList.add('hidden');
        for (const field of step.querySelectorAll('input')) field.disabled = true;
        setTimeout(() => showAuthForm('login-form'), 1500);
      }
    } catch (error) {
      message.textContent = error.message || 'Não foi possível redefinir a palavra-passe. Tenta novamente.';
    } finally {
      delete form.dataset.busy; setFormBusy(form, false);
    }
    return;
  }
  form.dataset.busy = '1'; setFormBusy(form, true);
  for (const field of step.querySelectorAll('input')) field.disabled = true;
  message.textContent = '';
  try {
    const { response, result } = await request('/api/auth/forgot', { method: 'POST', body: JSON.stringify({ identifier: values.identifier }) });
    message.textContent = result.message || result.error || 'Não foi possível enviar o código.';
    if (response.ok) {
      step.classList.remove('hidden');
      for (const field of step.querySelectorAll('input')) field.disabled = false;
      form.querySelector('input[name="code"]')?.focus();
    }
  } catch (error) {
    message.textContent = error.message || 'Não foi possível enviar o código. Tenta novamente.';
  } finally {
    delete form.dataset.busy; setFormBusy(form, false);
  }
});
function resetPublishDraft() {
  publishForm.reset();
  publishImages = [];
  renderImagePreviews();
  publishMessage.textContent = '';
}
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
  if (publishForm.dataset.busy === '1') return;
  if (imagePreparing) { publishMessage.textContent = 'A preparar as fotografias. Tenta novamente em instantes.'; return; }
  if (!publishImages.length) { publishMessage.textContent = 'Inclui pelo menos uma fotografia do produto antes de enviar.'; return; }
  const values = Object.fromEntries(new FormData(publishForm));
  delete values.image;
  values.image = publishImages[0];
  values.images = publishImages;
  publishForm.dataset.busy = '1'; setFormBusy(publishForm, true); publishMessage.textContent = '';
  try {
    const { response, result } = await request('/api/products', { method: 'POST', body: JSON.stringify(values), timeoutMs: 60000 });
    if (!response.ok) { publishMessage.textContent = result.error || 'Não foi possível enviar.'; return; }
    publishForm.reset();
    publishImages = [];
    renderImagePreviews();
    publishMessage.textContent = 'Produto entregue à Placa. A equipa vai revê-lo antes de o publicar.';
    await loadProfile();
  } catch (error) {
    publishMessage.textContent = error.message || 'Não foi possível enviar. Tenta novamente.';
  } finally {
    delete publishForm.dataset.busy; setFormBusy(publishForm, false);
  }
});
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
const resetToken = new URLSearchParams(location.search).get('reset');
document.querySelector('#reset-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (form.dataset.busy === '1') return;
  const message = form.querySelector('[data-message]');
  const values = Object.fromEntries(new FormData(form));
  form.dataset.busy = '1'; setFormBusy(form, true); message.textContent = '';
  try {
    const { response, result } = await request('/api/auth/reset', { method: 'POST', body: JSON.stringify({ token: resetToken, password: values.password }) });
    message.textContent = result.message || result.error || 'Não foi possível guardar a palavra-passe.';
    if (response.ok) { history.replaceState({}, '', '/entregar.html'); setTimeout(() => showAuthForm('login-form'), 1200); }
  } catch (error) {
    message.textContent = error.message || 'Não foi possível guardar a palavra-passe. Tenta novamente.';
  } finally {
    delete form.dataset.busy; setFormBusy(form, false);
  }
});
enhancePasswordFields();
resetPublishDraft();
(async () => {
  try {
    const { response, result } = await request('/api/auth/me');
    if (resetToken) { await setUser(null); showAuthForm('reset-form'); return; }
    await setUser(response.ok ? result.user : null);
    if (!response.ok) {
      showAuthForm('login-form');
      document.querySelector('#login-form input[name="identifier"]')?.focus();
    }
  } catch (error) {
    await setUser(null);
    showAuthForm(resetToken ? 'reset-form' : 'login-form');
    const form = document.querySelector(resetToken ? '#reset-form' : '#login-form');
    const message = form?.querySelector('[data-message]');
    if (message) message.textContent = error.message || 'Não foi possível ligar ao servidor. Tenta novamente.';
  }
})();
