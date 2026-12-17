const resetToken = new URLSearchParams(location.search).get('reset');
if (resetToken) location.replace(`/entregar?reset=${encodeURIComponent(resetToken)}`);

async function request(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  const result = await response.json();
  return { response, result };
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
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
loadPromoSettings();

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
  applyLeadAttribution();
  message.textContent = result.message;
});
