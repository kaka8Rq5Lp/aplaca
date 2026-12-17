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
function showAuthForm(id) {
  document.querySelectorAll('#auth-forms form').forEach((form) => form.classList.toggle('hidden', form.id !== id));
  const forgot = document.querySelector('#forgot-form');
  if (forgot && id !== 'forgot-form') {
    const step = forgot.querySelector('#forgot-code-step');
    forgot.reset(); step.classList.add('hidden');
    for (const field of step.querySelectorAll('input')) field.disabled = true;
  }
}
async function setUser(user) {
  const isCustomer = user?.role === 'user';
  const isAdmin = user?.role === 'admin';
  const loggedIn = Boolean(user);
  accountSection.classList.toggle('hidden', isCustomer);
  publishSection.classList.toggle('hidden', !isCustomer);
  document.querySelector('#auth-forms').classList.toggle('hidden', loggedIn);
  document.querySelector('#signed-out-copy').classList.toggle('hidden', loggedIn);
  document.querySelector('#admin-account-view').classList.toggle('hidden', !isAdmin);
  if (isCustomer) document.querySelector('#publish-user').textContent = user.name;
  if (isAdmin) document.querySelector('#admin-account-name').textContent = user.name;
}
async function logout() {
  await request('/api/auth/logout', { method: 'POST' });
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
  const message = form.querySelector('[data-message]');
  const values = Object.fromEntries(new FormData(form));
  const { response, result } = await request('/api/auth/reset', { method: 'POST', body: JSON.stringify({ token: resetToken, password: values.password }) });
  message.textContent = result.message || result.error;
  if (response.ok) { history.replaceState({}, '', '/entregar'); setTimeout(() => showAuthForm('login-form'), 1200); }
});
enhancePasswordFields();
renderImagePreviews();
(async () => {
  const { response, result } = await request('/api/auth/me');
  if (resetToken) { await setUser(null); showAuthForm('reset-form'); return; }
  await setUser(response.ok ? result.user : null);
  if (!response.ok) {
    showAuthForm('login-form');
    document.querySelector('#login-form input[name="identifier"]')?.focus();
  }
})();
