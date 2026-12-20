const productList = document.querySelector('#admin-list');
const opportunityList = document.querySelector('#opportunity-list');
const leadList = document.querySelector('#lead-list');
const removalList = document.querySelector('#removal-list');
const interestList = document.querySelector('#interest-list');
const authBox = document.querySelector('#admin-auth');
const dashboard = document.querySelector('#admin-dashboard');
const currency = new Intl.NumberFormat('pt-AO', { maximumFractionDigits: 0 });
const statusOptions = [
  ['detetada', 'Detetada'], ['em_validacao', 'Em validação'], ['aprovada', 'Aprovada'],
  ['a_procurar_produto', 'À procura de produto'], ['anuncio_ativo', 'Anúncio ativo'],
  ['convertida', 'Convertida'], ['arquivada', 'Arquivada'],
];
const leadStatuses = [['novo', 'Novo'], ['contactado', 'Contactado'], ['negociacao', 'Em negociação'], ['convertido', 'Convertido'], ['sem_resposta', 'Sem resposta'], ['arquivado', 'Arquivado']];
function esc(value) { return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function productPhotos(product) {
  if (Array.isArray(product.images) && product.images.length) return product.images.filter(Boolean);
  return product.image ? [product.image] : [];
}
function adminGallery(product) {
  const photos = productPhotos(product);
  if (!photos.length) return '';
  const thumbs = photos.length > 1
    ? `<div class="admin-gallery-thumbs">${photos.map((src, index) => `<button type="button" class="admin-gallery-thumb${index === 0 ? ' active' : ''}" data-gallery-thumb data-src="${esc(src)}" aria-label="Fotografia ${index + 1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join('')}</div>`
    : '';
  return `<div class="admin-gallery"><img class="admin-photo" data-gallery-main src="${esc(photos[0])}" alt="${esc(product.title)}">${thumbs}</div>`;
}
const productLabel = (p) => ({ submetido: 'À revisão', publicado: 'Publicado', reservado: 'Reservado', vendido: 'Vendido', suspenso: 'Suspenso' })[p.status] || p.status || 'Sem estado';
function productActions(p) {
  const id = esc(p.id);
  const buttons = [];
  if (p.status === 'submetido') buttons.push(`<button class="primary" data-product-action="publish" data-id="${id}">Publicar</button>`);
  if (p.status === 'publicado') {
    buttons.push(`<button class="${p.featured ? '' : 'feature'}" data-product-action="feature" data-id="${id}" data-featured="${p.featured ? 'true' : 'false'}">${p.featured ? 'Remover destaque' : 'Pôr em destaque'}</button>`);
    if (!p.paymentConfirmed) buttons.push(`<button data-product-action="payment" data-id="${id}">Confirmar pagamento</button>`);
    if (!p.deliveryConfirmed) buttons.push(`<button data-product-action="delivery" data-id="${id}">Confirmar entrega</button>`);
    if (p.paymentConfirmed && p.deliveryConfirmed) buttons.push(`<button class="primary" data-product-action="complete" data-id="${id}">Concluir venda</button>`);
  }
  if (p.status === 'vendido') buttons.push('<strong class="status">Venda concluída</strong>');
  buttons.push(`<button class="danger" data-product-action="delete" data-id="${id}">Eliminar</button>`);
  return buttons.join('');
}
const demandLabel = (value) => ({ baixo: 'Baixa procura', medio: 'Procura média', alto: 'Procura alta' })[value] || value;
const trendLabel = (value) => ({ a_subir: 'A subir ↗', estavel: 'Estável →', a_descer: 'A descer ↘' })[value] || value;
async function request(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  const result = await response.json();
  return { response, result };
}
function showLogin(message = '') {
  authBox.classList.remove('hidden'); dashboard.classList.add('hidden');
  const forgot = document.querySelector('#admin-forgot'); const login = document.querySelector('#admin-login');
  if (forgot) forgot.classList.add('hidden'); if (login) login.classList.remove('hidden');
  const err = document.querySelector('#admin-login [data-error]'); if (err) err.textContent = message;
}
function showDashboard(user) {
  authBox.classList.add('hidden'); dashboard.classList.remove('hidden');
  document.querySelector('#admin-identity').textContent = `Sessão: ${user.name} · ${user.email} · Angola`;
  refreshAll().catch(showError);
}
async function refreshProducts() {
  const { response, result: products } = await request('/api/admin/products');
  if (response.status === 401 || response.status === 403) { showLogin(response.status === 403 ? 'Esta área é exclusiva da equipa APlaca.' : 'A sessão terminou. Entra novamente.'); return; }
  if (!products.length) { productList.innerHTML = '<div class="empty">Ainda não recebemos produtos. Os novos envios aparecem aqui.</div>'; return; }
  productList.innerHTML = products.map((p) => `<article class="admin-card"><div><span class="status">${esc(productLabel(p))}</span>${p.featured ? '<span class="status featured">Em destaque</span>' : ''}${adminGallery(p)}<h2>${esc(p.title)}</h2><p class="muted">${esc(p.ownerName)} · ${esc(p.location)} · ${currency.format(p.price)} Kz</p><p class="muted">Pagamento: ${p.paymentConfirmed ? 'confirmado' : 'pendente'} · Entrega: ${p.deliveryConfirmed ? 'confirmada' : 'pendente'}</p>${p.description ? `<p>${esc(p.description)}</p>` : ''}</div><div class="admin-actions">${productActions(p)}</div></article>`).join('');
}
async function refreshOpportunities() {
  const { response, result: opportunities } = await request('/api/admin/opportunities');
  if (response.status === 401 || response.status === 403) { showLogin('A sessão administrativa terminou. Entra novamente.'); return; }
  const active = opportunities.filter((item) => !['convertida', 'arquivada'].includes(item.status)).length;
  const approved = opportunities.filter((item) => item.status === 'aprovada' || item.status === 'a_procurar_produto').length;
  const seeking = opportunities.filter((item) => item.status === 'a_procurar_produto').length;
  document.querySelector('#opportunity-stats').innerHTML = `<div class="opportunity-stat"><strong>${opportunities.length}</strong>Total registado · Angola</div><div class="opportunity-stat"><strong>${active}</strong>Em acompanhamento</div><div class="opportunity-stat"><strong>${approved}</strong>Aprovadas</div><div class="opportunity-stat"><strong>${seeking}</strong>À procura de produto</div>`;
  if (!opportunities.length) { opportunityList.innerHTML = '<div class="empty">Ainda não há sinais de procura registados. Cria o primeiro à esquerda.</div>'; return; }
  opportunityList.innerHTML = opportunities.map((item) => {
    const selected = statusOptions.map(([value, label]) => `<option value="${value}" ${item.status === value ? 'selected' : ''}>${label}</option>`).join('');
    return `<article class="admin-card"><div><span class="market-label">Angola · Kz</span><h2>${esc(item.category)}</h2><p class="muted">${esc(item.location)} · ${esc(item.source)}</p><div class="opportunity-meta"><span class="status">${esc(demandLabel(item.demandLevel))}</span><span class="trend">${esc(trendLabel(item.trend))}</span>${item.signalVolume !== null ? `<span class="trend">Volume: ${esc(item.signalVolume)}</span>` : ''}${item.targetPrice !== null ? `<span class="trend">Alvo: ${currency.format(item.targetPrice)} Kz</span>` : ''}</div>${item.details ? `<p>${esc(item.details)}</p>` : ''}<p class="muted">Registada ${new Date(item.createdAt).toLocaleDateString('pt-AO')}</p></div><div class="admin-actions"><select aria-label="Estado da oportunidade" data-opportunity-status data-id="${esc(item.id)}" data-current="${esc(item.status)}">${selected}</select></div></article>`;
  }).join('');
}
async function refreshLeads() {
  const { response, result: leads } = await request('/api/admin/leads');
  if (response.status === 401 || response.status === 403) { showLogin('A sessão administrativa terminou. Entra novamente.'); return; }
  const open = leads.filter((lead) => !['convertido', 'arquivado'].includes(lead.status)).length;
  const contacted = leads.filter((lead) => ['contactado', 'negociacao'].includes(lead.status)).length;
  const converted = leads.filter((lead) => lead.status === 'convertido').length;
  document.querySelector('#lead-stats').innerHTML = `<div class="opportunity-stat"><strong>${leads.length}</strong>Pedidos recebidos</div><div class="opportunity-stat"><strong>${open}</strong>Em acompanhamento</div><div class="opportunity-stat"><strong>${contacted}</strong>Contactados</div><div class="opportunity-stat"><strong>${converted}</strong>Convertidos</div>`;
  const demand = new Map();
  for (const lead of leads) {
    const key = `${lead.productNeed.trim().toLocaleLowerCase()}|${lead.location.trim().toLocaleLowerCase()}`;
    const item = demand.get(key) || { productNeed: lead.productNeed, location: lead.location, count: 0 };
    item.count += 1; demand.set(key, item);
  }
  const top = [...demand.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  document.querySelector('#lead-demand').innerHTML = top.length ? top.map((item) => `<div class="opportunity-stat"><strong>${item.count} pedido${item.count === 1 ? '' : 's'}</strong>${esc(item.productNeed)} · ${esc(item.location)}</div>`).join('') : '<p class="muted">Os pedidos recebidos vão mostrar aqui o que as pessoas procuram em Luanda.</p>';
  if (!leads.length) { leadList.innerHTML = '<div class="empty">Ainda não há pedidos. Os formulários enviados pela app vão aparecer aqui.</div>'; return; }
  leadList.innerHTML = leads.map((lead) => {
    const options = leadStatuses.map(([value, label]) => `<option value="${value}" ${lead.status === value ? 'selected' : ''}>${label}</option>`).join('');
    return `<article class="admin-card"><div><span class="market-label">Angola · ${esc(lead.location)}</span><h2>${esc(lead.productNeed)}</h2><p class="muted">${esc(lead.category)} · Pedido de ${esc(lead.name)}</p><p><a href="tel:${esc(lead.phone)}">${esc(lead.phone)}</a>${lead.email ? ` · <a href="mailto:${esc(lead.email)}">${esc(lead.email)}</a>` : ''}</p><p class="muted">Origem: ${esc(lead.source)}${lead.keyword ? ` · Palavra-chave: ${esc(lead.keyword)}` : ''}${lead.campaign ? ` · Campanha: ${esc(lead.campaign)}` : ''}</p>${lead.targetPrice !== null ? `<p class="muted">Orçamento: até ${currency.format(lead.targetPrice)} Kz</p>` : ''}${lead.message ? `<p>${esc(lead.message)}</p>` : ''}<p class="muted">Autorização registada em ${new Date(lead.consent.acceptedAt).toLocaleString('pt-AO')}</p></div><div class="admin-actions"><select aria-label="Estado do contacto" data-lead-status data-id="${esc(lead.id)}" data-current="${esc(lead.status)}">${options}</select></div></article>`;
  }).join('');
}
async function refreshRemovals() {
  const { response, result: requests } = await request('/api/admin/image-removals');
  if (response.status === 401 || response.status === 403) { showLogin('A sessão administrativa terminou. Entra novamente.'); return; }
  if (!requests.length) { removalList.innerHTML = '<div class="empty">Ainda não há pedidos de remoção de fotografias.</div>'; return; }
  const labels = { pendente: 'Pendente', aprovada: 'Aprovada', recusada: 'Recusada', expirada: 'Expirada' };
  removalList.innerHTML = requests.map((item) => {
    const pending = item.status === 'pendente';
    const photo = item.image ? `<img class="removal-photo" src="${esc(item.image)}" alt="Fotografia a remover" loading="lazy">` : '<p class="muted">A fotografia já não está disponível.</p>';
    const position = item.currentIndex != null ? item.currentIndex + 1 : item.imageIndex + 1;
    return `<article class="admin-card"><div><span class="status">${esc(labels[item.status] || item.status)}</span>${photo}<h2>${esc(item.productTitle)}</h2><p class="muted">${esc(item.ownerName)} · Fotografia ${position}</p><p class="muted">Pedido em ${new Date(item.createdAt).toLocaleString('pt-AO')}</p></div><div class="admin-actions">${pending ? `<button class="primary" data-removal-action="approve" data-id="${esc(item.id)}">Aprovar remoção</button><button data-removal-action="reject" data-id="${esc(item.id)}">Recusar</button>` : ''}</div></article>`;
  }).join('');
}
async function refreshInterests() {
  const { response, result: interests } = await request('/api/admin/interests');
  if (response.status === 401 || response.status === 403) { showLogin('A sessão administrativa terminou. Entra novamente.'); return; }
  const products = new Set(interests.map((item) => item.productId)).size;
  const buyers = new Set(interests.map((item) => item.userId)).size;
  document.querySelector('#interest-stats').innerHTML = `<div class="opportunity-stat"><strong>${interests.length}</strong>Interesses recebidos</div><div class="opportunity-stat"><strong>${products}</strong>Produtos com interesse</div><div class="opportunity-stat"><strong>${buyers}</strong>Clientes interessados</div>`;
  if (!interests.length) { interestList.innerHTML = '<div class="empty">Ainda não há interesses registados. Quando um cliente tocar em “Tenho interesse”, aparece aqui.</div>'; return; }
  interestList.innerHTML = interests.map((item) => {
    const contacts = [item.userPhone ? `<a href="tel:${esc(item.userPhone)}">${esc(item.userPhone)}</a>` : '', item.userEmail ? `<a href="mailto:${esc(item.userEmail)}">${esc(item.userEmail)}</a>` : ''].filter(Boolean).join(' · ');
    const price = typeof item.productPrice === 'number' ? ` · ${currency.format(item.productPrice)} Kz` : '';
    const status = item.productStatus ? ` · ${esc(productLabel({ status: item.productStatus }))}` : '';
    return `<article class="admin-card"><div><span class="status">Interesse</span><h2>${esc(item.productTitle)}${price}</h2><p class="muted">Cliente: ${esc(item.name || 'Sem nome')}${status}</p><p>${contacts || '<span class="muted">Contacto indisponível</span>'}</p><p class="muted">Registado em ${new Date(item.createdAt).toLocaleString('pt-AO')}</p></div></article>`;
  }).join('');
}
async function refreshSettings() {
  const { response, result } = await request('/api/admin/settings');
  if (response.status === 401 || response.status === 403) { showLogin('A sessão administrativa terminou. Entra novamente.'); return; }
  const input = document.querySelector('#promo-form input[name="promoText"]');
  if (response.ok && input) input.value = result.promoText || '';
}
async function refreshAll() { await Promise.all([refreshProducts(), refreshInterests(), refreshOpportunities(), refreshLeads(), refreshRemovals(), refreshSettings()]); }
async function checkAdminSession() {
  const [{ response, result }, { result: setup }] = await Promise.all([request('/api/auth/me'), request('/api/auth/admin-setup')]);
  document.querySelector('#bootstrap-box').classList.toggle('hidden', !setup.available);
  if (response.ok && result.user.role === 'admin') showDashboard(result.user);
  else showLogin(response.ok ? 'Esta área é exclusiva da equipa APlaca.' : '');
}
document.querySelector('#admin-login').addEventListener('submit', async (event) => {
  event.preventDefault(); const form = event.currentTarget; const values = Object.fromEntries(new FormData(form));
  const { response, result } = await request('/api/auth/admin-login', { method: 'POST', body: JSON.stringify(values) });
  if (!response.ok) { form.querySelector('[data-error]').textContent = result.error; return; }
  form.reset(); showDashboard(result.user);
});
document.querySelector('#admin-bootstrap').addEventListener('submit', async (event) => {
  event.preventDefault(); const form = event.currentTarget; const values = Object.fromEntries(new FormData(form));
  const { response, result } = await request('/api/auth/admin-bootstrap', { method: 'POST', body: JSON.stringify(values) });
  if (!response.ok) { form.querySelector('[data-error]').textContent = result.error; return; }
  form.reset(); showDashboard(result.user);
});
document.querySelector('#refresh').addEventListener('click', () => refreshAll().catch(showError));
document.querySelector('#admin-logout').addEventListener('click', async () => { await request('/api/auth/logout', { method: 'POST' }); showLogin('Sessão terminada.'); });
for (const tab of document.querySelectorAll('[data-admin-tab]')) tab.addEventListener('click', async () => {
  const selected = tab.dataset.adminTab;
  document.querySelectorAll('[data-admin-tab]').forEach((item) => item.classList.toggle('active', item === tab));
  document.querySelector('#products-section').classList.toggle('hidden', selected !== 'products');
  document.querySelector('#interests-section').classList.toggle('hidden', selected !== 'interests');
  document.querySelector('#promo-section').classList.toggle('hidden', selected !== 'promo');
  document.querySelector('#removals-section').classList.toggle('hidden', selected !== 'removals');
  document.querySelector('#opportunities-section').classList.toggle('hidden', selected !== 'opportunities');
  document.querySelector('#leads-section').classList.toggle('hidden', selected !== 'leads');
  if (selected === 'interests') await refreshInterests();
  if (selected === 'promo') await refreshSettings();
  if (selected === 'removals') await refreshRemovals();
  if (selected === 'opportunities') await refreshOpportunities();
  if (selected === 'leads') await refreshLeads();
});
document.querySelector('#promo-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget; const message = document.querySelector('#promo-message');
  const values = Object.fromEntries(new FormData(form));
  const { response, result } = await request('/api/admin/settings', { method: 'POST', body: JSON.stringify(values) });
  if (!response.ok) { message.textContent = result.error || 'Não foi possível guardar.'; return; }
  form.querySelector('input[name="promoText"]').value = result.promoText || '';
  message.textContent = 'Mensagem guardada. Já aparece na barra do topo da app.';
});
document.querySelector('#opportunity-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const form = event.currentTarget; const message = document.querySelector('#opportunity-message');
  const values = Object.fromEntries(new FormData(form));
  const { response, result } = await request('/api/admin/opportunities', { method: 'POST', body: JSON.stringify(values) });
  if (!response.ok) { message.textContent = result.error || 'Não foi possível guardar.'; return; }
  form.reset(); message.textContent = 'Sinal de procura registado para Angola.';
  await refreshOpportunities();
});
productList.addEventListener('click', (event) => {
  const thumb = event.target.closest('[data-gallery-thumb]');
  if (!thumb) return;
  const gallery = thumb.closest('.admin-gallery');
  const main = gallery?.querySelector('[data-gallery-main]');
  if (!main) return;
  main.src = thumb.dataset.src;
  gallery.querySelectorAll('[data-gallery-thumb]').forEach((item) => item.classList.toggle('active', item === thumb));
});
productList.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-product-action]'); if (!button) return;
  const action = button.dataset.productAction;
  const labels = { publish: 'publicar este produto', feature: button.dataset.featured === 'true' ? 'remover este produto dos destaques' : 'pôr este produto em destaque', payment: 'registar o pagamento como confirmado', delivery: 'registar a entrega como confirmada', complete: 'concluir esta venda', delete: 'eliminar este produto' };
  if (!window.confirm(`Queres ${labels[action]}?`)) return;
  const url = action === 'delete'
    ? `/api/admin/products/${encodeURIComponent(button.dataset.id)}`
    : `/api/admin/products/${encodeURIComponent(button.dataset.id)}/${action}`;
  const options = { method: action === 'delete' ? 'DELETE' : 'POST' };
  if (action === 'feature') options.body = JSON.stringify({ featured: button.dataset.featured !== 'true' });
  const { response, result } = await request(url, options);
  if (!response.ok) window.alert(result.error || 'Não foi possível atualizar.');
  await refreshProducts();
});
opportunityList.addEventListener('change', async (event) => {
  const select = event.target.closest('[data-opportunity-status]'); if (!select) return;
  const previous = select.dataset.current;
  const { response, result } = await request(`/api/admin/opportunities/${encodeURIComponent(select.dataset.id)}/status`, { method: 'POST', body: JSON.stringify({ status: select.value }) });
  if (!response.ok) { select.value = previous; window.alert(result.error || 'Não foi possível alterar o estado.'); return; }
  select.dataset.current = result.status; await refreshOpportunities();
});
leadList.addEventListener('change', async (event) => {
  const select = event.target.closest('[data-lead-status]'); if (!select) return;
  const previous = select.dataset.current;
  const { response, result } = await request(`/api/admin/leads/${encodeURIComponent(select.dataset.id)}/status`, { method: 'POST', body: JSON.stringify({ status: select.value }) });
  if (!response.ok) { select.value = previous; window.alert(result.error || 'Não foi possível alterar o estado.'); return; }
  select.dataset.current = result.status; await refreshLeads();
});
removalList.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-removal-action]'); if (!button) return;
  const action = button.dataset.removalAction;
  if (!window.confirm(action === 'approve' ? 'Remover esta fotografia do produto?' : 'Recusar este pedido de remoção?')) return;
  const { response, result } = await request(`/api/admin/image-removals/${encodeURIComponent(button.dataset.id)}/${action}`, { method: 'POST' });
  if (!response.ok) window.alert(result.error || 'Não foi possível concluir o pedido.');
  await refreshRemovals(); await refreshProducts();
});
function showError() { productList.innerHTML = '<div class="empty">Não foi possível carregar o painel.</div>'; }
const adminLoginForm = document.querySelector('#admin-login');
const adminForgotForm = document.querySelector('#admin-forgot');
document.querySelector('#admin-forgot-toggle').addEventListener('click', () => {
  adminLoginForm.classList.add('hidden'); adminForgotForm.classList.remove('hidden');
  adminForgotForm.querySelector('[data-error]').textContent = '';
  adminForgotForm.querySelector('input[name="identifier"]')?.focus();
});
document.querySelector('#admin-forgot-back').addEventListener('click', () => {
  adminForgotForm.classList.add('hidden'); adminForgotForm.reset();
  const step = adminForgotForm.querySelector('#admin-forgot-step');
  step.classList.add('hidden');
  for (const field of step.querySelectorAll('input')) field.disabled = true;
  adminLoginForm.classList.remove('hidden');
});
adminForgotForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const message = form.querySelector('[data-error]');
  const step = form.querySelector('#admin-forgot-step');
  const values = Object.fromEntries(new FormData(form));
  if (!step.classList.contains('hidden')) {
    if (values.password !== values.confirm) { message.textContent = 'As palavras-passe não coincidem.'; return; }
    const { response, result } = await request('/api/auth/reset-code', { method: 'POST', body: JSON.stringify({ identifier: values.identifier, code: values.code, password: values.password }) });
    message.textContent = result.message || result.error;
    if (response.ok) {
      form.reset(); step.classList.add('hidden');
      for (const field of step.querySelectorAll('input')) field.disabled = true;
      setTimeout(() => { adminForgotForm.classList.add('hidden'); adminLoginForm.classList.remove('hidden'); }, 1500);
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
checkAdminSession().catch(() => showLogin('Não foi possível ligar ao servidor APlaca.'));
