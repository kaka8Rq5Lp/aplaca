import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createHash, randomBytes, randomInt, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';

const root = fileURLToPath(new URL('../', import.meta.url));
try { process.loadEnvFile(join(root, '.env')); } catch {}
const databaseDir = join(root, 'backend', 'database');
const databaseFile = join(databaseDir, 'data.json');
const port = Number(process.env.PORT || 4173);
const scrypt = promisify(scryptCallback);
const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const androidAppDownloadUrl = 'https://github.com/kaka8Rq5Lp/aplaca/releases/latest/download/APlaca.apk';
const androidAppVersionUrl = 'https://github.com/kaka8Rq5Lp/aplaca/releases/latest/download/version.json';
const androidAppVersionFallback = { versionCode: 3, versionName: '1.1.1' };
const androidAppVersionCacheMs = 60 * 1000;
const androidAppVersionRetryMs = 30 * 1000;
let androidAppVersionCache = { value: null, expires: 0, failedAt: 0 };

async function readAndroidAppVersion() {
  const now = Date.now();
  if (androidAppVersionCache.value && now < androidAppVersionCache.expires) return androidAppVersionCache.value;
  if (now - androidAppVersionCache.failedAt < androidAppVersionRetryMs) return androidAppVersionCache.value || androidAppVersionFallback;
  try {
    const response = await fetch(androidAppVersionUrl, {
      headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) {
      const data = await response.json();
      const versionCode = Number(data.versionCode);
      const versionName = typeof data.versionName === 'string' ? data.versionName.trim() : '';
      if (Number.isInteger(versionCode) && versionCode > 0 && versionName) {
        androidAppVersionCache = { value: { versionCode, versionName }, expires: Date.now() + androidAppVersionCacheMs, failedAt: 0 };
        return androidAppVersionCache.value;
      }
    }
    androidAppVersionCache.failedAt = Date.now();
  } catch {
    androidAppVersionCache.failedAt = Date.now();
  }
  return androidAppVersionCache.value || androidAppVersionFallback;
}

async function readStore(lock = false) {
  if (process.env.VENDE_STORAGE === 'netlify') {
    const { readNetlifyStore } = await import('./netlify-store.mjs');
    return readNetlifyStore(lock);
  }
  if (process.env.VENDE_STORAGE === 'postgres') {
    const { readPostgresStore } = await import('./postgres-store.mjs');
    return readPostgresStore(lock);
  }
  try {
    const data = JSON.parse(await readFile(databaseFile, 'utf8'));
    data.products ||= []; data.interests ||= []; data.opportunities ||= []; data.leads ||= []; data.users ||= []; data.sessions ||= []; data.passwordResets ||= []; data.imageRemovalRequests ||= []; data.settings ||= {};
    return data;
  }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const initial = { products: [], interests: [], opportunities: [], leads: [], users: [], sessions: [], passwordResets: [], imageRemovalRequests: [], settings: {} };
    await saveStore(initial);
    return initial;
  }
}

async function saveStore(data) {
  if (process.env.VENDE_STORAGE === 'netlify') {
    const { saveNetlifyStore } = await import('./netlify-store.mjs');
    return saveNetlifyStore(data);
  }
  if (process.env.VENDE_STORAGE === 'postgres') {
    const { savePostgresStore } = await import('./postgres-store.mjs');
    return savePostgresStore(data);
  }
  await mkdir(databaseDir, { recursive: true });
  await writeFile(databaseFile, JSON.stringify(data, null, 2), 'utf8');
}

async function finishStore(data, success) {
  if (process.env.VENDE_STORAGE === 'netlify' && data) {
    const { finishNetlifyStore } = await import('./netlify-store.mjs');
    await finishNetlifyStore(data, success);
  }
  if (process.env.VENDE_STORAGE === 'postgres' && data) {
    const { finishPostgresStore } = await import('./postgres-store.mjs');
    await finishPostgresStore(data, success);
  }
}

function send(res, status, value, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(type.startsWith('application/json') ? JSON.stringify(value) : value);
}

async function body(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 6_000_000) {
      const error = new Error('Pedido demasiado grande.');
      error.status = 413;
      throw error;
    }
  }
  return raw ? JSON.parse(raw) : {};
}

function cleanText(value, max = 300) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

const defaultPromoText = 'Promoção imperdível · **30% OFF** com o código **APLACA30**';
function publicSettings(store) {
  return { promoText: store.settings?.promoText || defaultPromoText };
}

function cleanImage(value, maxLength = 4_000_000) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return '';
  return trimmed.length <= maxLength ? trimmed : '';
}

const maxProductImages = 8;
const maxProductImageLength = 650_000;
function cleanImages(input) {
  if (Array.isArray(input.images)) {
    const images = [];
    for (const value of input.images) {
      const image = cleanImage(value, maxProductImageLength);
      if (image) images.push(image);
      if (images.length >= maxProductImages) break;
    }
    return images;
  }
  const legacy = cleanImage(input.image);
  return legacy ? [legacy] : [];
}

function normalizeEmail(value) { return cleanText(value, 254).toLowerCase(); }
const publishedProductStatuses = ['publicado', 'reservado', 'vendido', 'suspenso'];
function productImageList(product) {
  if (Array.isArray(product.images) && product.images.length) return product.images.filter(Boolean);
  return product.image ? [product.image] : [];
}
function imageHash(value) { return createHash('sha256').update(value).digest('hex'); }
function normalizePhone(value) { return cleanText(value, 32).replace(/[^\d+]/g, ''); }
function publicUser(user) { return { id: user.id, name: user.name, phone: user.phone, email: user.email, role: user.role, createdAt: user.createdAt }; }
function cookieToken(req) {
  const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map((part) => {
    const index = part.indexOf('=');
    return index < 0 ? ['', ''] : [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
  }));
  return cookies.vende_session || '';
}
function tokenHash(token) { return createHash('sha256').update(token).digest('hex'); }
function isSecureRequest(req) {
  if (req.socket.encrypted) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return proto === 'https';
}
const nativeAppOrigins = new Set(['https://localhost', 'capacitor://localhost', 'ionic://localhost']);
function isNativeAppOrigin(origin) { return nativeAppOrigins.has(origin); }
function isNativeAppRequest(req) {
  return isNativeAppOrigin(req.headers.origin || '') || String(req.headers['x-aplaca-client'] || '').toLowerCase() === 'native';
}
function requestSameSite(req) { return isNativeAppRequest(req) ? 'None' : 'Lax'; }
function setSessionCookie(req, res, token) {
  const sameSite = requestSameSite(req);
  const secure = isSecureRequest(req) || sameSite === 'None' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `vende_session=${encodeURIComponent(token)}; HttpOnly; SameSite=${sameSite}; Path=/; Max-Age=${Math.floor(sessionLifetimeMs / 1000)}${secure}`);
}
function clearSessionCookie(req, res) {
  const sameSite = requestSameSite(req);
  const secure = isSecureRequest(req) || sameSite === 'None' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `vende_session=; HttpOnly; SameSite=${sameSite}; Path=/; Max-Age=0${secure}`);
}
async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const derived = await scrypt(password, salt, 64);
  return { salt, hash: Buffer.from(derived).toString('hex') };
}
async function sessionUser(req, store) {
  const token = cookieToken(req);
  if (!token) return null;
  const session = store.sessions.find((item) => item.tokenHash === tokenHash(token) && item.expiresAt > Date.now());
  if (!session) return null;
  return store.users.find((user) => user.id === session.userId) || null;
}
async function startSession(req, res, store, user) {
  const token = randomBytes(32).toString('base64url');
  store.sessions = store.sessions.filter((item) => item.expiresAt > Date.now());
  store.sessions.push({ id: randomUUID(), userId: user.id, tokenHash: tokenHash(token), createdAt: Date.now(), expiresAt: Date.now() + sessionLifetimeMs });
  await saveStore(store);
  setSessionCookie(req, res, token);
}
function validPassword(password) { return typeof password === 'string' && password.length >= 11 && password.length <= 256; }

const resetLifetimeMs = 10 * 60 * 1000;
const resetCooldownMs = 60 * 1000;
const resetMaxAttempts = 5;
const mailFrom = process.env.SMTP_FROM || process.env.EMAIL_FROM || process.env.SMTP_USER || 'noreply@aplaca.ao';
const mailFromName = process.env.SMTP_FROM_NAME || 'APlaca';
let mailTransport = null;
function getMailTransport() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  if (!mailTransport) {
    mailTransport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: false,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return mailTransport;
}
function resetEmailHtml(code, link) {
  return `<div style="font-family:Arial,sans-serif;background:#f6f8fb;padding:24px">
    <div style="max-width:440px;margin:auto;background:#fff;border-radius:16px;padding:28px;border:1px solid #e2e8f0">
      <div style="font-size:20px;font-weight:800;color:#f26b21">APlaca</div>
      <p style="color:#0e1a2b;font-size:14px;margin:18px 0 6px">O teu código de recuperação:</p>
      <div style="font-size:34px;font-weight:800;letter-spacing:8px;color:#0e1a2b;background:#f6f8fb;border-radius:12px;text-align:center;padding:14px">${code}</div>
      <p style="color:#6b7280;font-size:13px;margin:14px 0 0">Válido por 10 minutos. Se não pediste isto, ignora este email.</p>
      <p style="margin:18px 0 0"><a href="${link}" style="color:#f26b21;font-weight:700;font-size:13px">Ou define a palavra-passe por aqui</a></p>
      <p style="color:#94a3b8;font-size:11px;margin:16px 0 0">APlaca — vendemos por ti</p>
    </div></div>`;
}
async function sendBrevoApiEmail(email, code, link) {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: mailFromName, email: mailFrom },
      to: [{ email }],
      subject: 'APlaca — Código de recuperação',
      htmlContent: resetEmailHtml(code, link),
    }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Brevo API ${response.status}: ${text.slice(0, 200)}`);
  console.log(`Email de recuperação aceite pela Brevo API (${email}): ${text.slice(0, 200)}`);
}
async function sendResetEmail(email, code, link) {
  if (process.env.BREVO_API_KEY) {
    try {
      await Promise.race([
        sendBrevoApiEmail(email, code, link),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 20000)),
      ]);
      return true;
    } catch (error) {
      console.error('Falha a enviar email de recuperação (Brevo API):', error.message);
      return false;
    }
  }
  const transport = getMailTransport();
  if (!transport) {
    if (process.env.NODE_ENV !== 'production') console.log(`APlaca recuperação local (${email}): código ${code} | ${link}`);
    return false;
  }
  try {
    await Promise.race([
      transport.sendMail({
        from: { name: mailFromName, address: mailFrom },
        to: email,
        subject: 'APlaca — Código de recuperação',
        html: resetEmailHtml(code, link),
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 20000)),
    ]);
    return true;
  } catch (error) {
    console.error('Falha a enviar email de recuperação:', error.message);
    return false;
  }
}

async function registerUser(store, input, role = 'user') {
  const name = cleanText(input.name, 100);
  const phone = normalizePhone(input.phone);
  const email = normalizeEmail(input.email);
  const password = input.password;
  if (name.length < 2 || !/^\+?\d{7,15}$/.test(phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !validPassword(password)) {
    return { error: 'Indica nome, telefone válido, email válido e palavra-passe com pelo menos 11 caracteres.' };
  }
  if (store.users.some((user) => user.email === email || user.phone === phone)) return { error: 'Já existe uma conta com esse telefone ou email.' };
  const credentials = await hashPassword(password);
  const user = { id: randomUUID(), name, phone, email, role, passwordSalt: credentials.salt, passwordHash: credentials.hash, createdAt: new Date().toISOString() };
  store.users.push(user);
  return { user };
}

async function authenticate(store, input) {
  const identifier = cleanText(input.identifier, 254);
  const email = normalizeEmail(identifier);
  const phone = normalizePhone(identifier);
  const user = store.users.find((item) => item.email === email || item.phone === phone);
  if (!user || typeof input.password !== 'string') return null;
  const actual = Buffer.from((await hashPassword(input.password, user.passwordSalt)).hash, 'hex');
  const expected = Buffer.from(user.passwordHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? user : null;
}

async function handleRequest(req, res) {
  const origin = req.headers.origin || '';
  if (isNativeAppOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-APlaca-Client');
      res.setHeader('Access-Control-Max-Age', '600');
      res.writeHead(204);
      res.end();
      return;
    }
  }
  let store;
  let success = true;
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const method = req.method || 'GET';
    const path = decodeURIComponent(url.pathname);
    if (path === '/download/android' && method === 'GET') {
      res.writeHead(302, { Location: androidAppDownloadUrl, 'Cache-Control': 'no-store' });
      res.end();
      return;
    }
    if (path === '/api/app/version' && method === 'GET') {
      const base = (process.env.SITE_URL || `https://${req.headers.host || 'aplaca.onrender.com'}`).replace(/\/$/, '');
      return send(res, 200, {
        android: { ...(await readAndroidAppVersion()), downloadUrl: `${base}/download/android` },
      });
    }
    store = await readStore(method !== 'GET');
    const user = await sessionUser(req, store);

    if (path === '/api/health' && method === 'GET') return send(res, 200, { ok: true, app: 'APlaca' });
    if (path === '/api/auth/register' && method === 'POST') {
      const result = await registerUser(store, await body(req));
      if (result.error) return send(res, 400, { error: result.error });
      await startSession(req, res, store, result.user);
      return send(res, 201, { user: publicUser(result.user) });
    }
    if (path === '/api/auth/login' && method === 'POST') {
      const found = await authenticate(store, await body(req));
      if (!found || found.role !== 'user') return send(res, 401, { error: 'Telefone/email ou palavra-passe incorretos.' });
      await startSession(req, res, store, found);
      return send(res, 200, { user: publicUser(found) });
    }
    if (path === '/api/auth/admin-login' && method === 'POST') {
      const found = await authenticate(store, await body(req));
      if (!found || found.role !== 'admin') return send(res, 401, { error: 'Credenciais de administrador inválidas.' });
      await startSession(req, res, store, found);
      return send(res, 200, { user: publicUser(found) });
    }
    if (path === '/api/auth/admin-bootstrap' && method === 'POST') {
      if (store.users.some((item) => item.role === 'admin')) return send(res, 409, { error: 'O administrador inicial já foi criado.' });
      const input = await body(req);
      const requiresBootstrapToken = ['netlify', 'postgres'].includes(process.env.VENDE_STORAGE || '');
      if (requiresBootstrapToken && (!process.env.VENDE_ADMIN_BOOTSTRAP_TOKEN || input.bootstrapToken !== process.env.VENDE_ADMIN_BOOTSTRAP_TOKEN)) {
        return send(res, 403, { error: 'O código de configuração do primeiro administrador está ausente ou incorreto.' });
      }
      const result = await registerUser(store, input, 'admin');
      if (result.error) return send(res, 400, { error: result.error });
      await startSession(req, res, store, result.user);
      return send(res, 201, { user: publicUser(result.user) });
    }
    if (path === '/api/auth/me' && method === 'GET') return user ? send(res, 200, { user: publicUser(user) }) : send(res, 401, { error: 'Sessão não iniciada.' });
    if (path === '/api/auth/admin-setup' && method === 'GET') return send(res, 200, { available: !store.users.some((item) => item.role === 'admin') });
    if (path === '/api/auth/logout' && method === 'POST') {
      const token = cookieToken(req);
      store.sessions = store.sessions.filter((item) => item.tokenHash !== tokenHash(token));
      await saveStore(store); clearSessionCookie(req, res);
      return send(res, 200, { ok: true });
    }
    if (path === '/api/auth/forgot' && method === 'POST') {
      const input = await body(req);
      const identifier = cleanText(input.identifier, 254);
      const email = normalizeEmail(identifier); const phone = normalizePhone(identifier);
      const found = store.users.find((item) => item.email === email || item.phone === phone);
      const generic = { message: 'Se existir uma conta com esses dados, enviámos um código de 6 dígitos para o email associado. Verifica a caixa de entrada e o spam.' };
      if (!found) return send(res, 200, generic);
      const recent = store.passwordResets.find((item) => item.userId === found.id && item.createdAt && Date.now() - item.createdAt < resetCooldownMs);
      if (recent) return send(res, 200, generic);
      const rawToken = randomBytes(32).toString('base64url');
      const code = String(randomInt(100000, 1000000));
      store.passwordResets = store.passwordResets.filter((item) => item.userId !== found.id);
      store.passwordResets.push({ userId: found.id, tokenHash: tokenHash(rawToken), codeHash: tokenHash(code), attempts: 0, createdAt: Date.now(), expiresAt: Date.now() + resetLifetimeMs });
      await saveStore(store);
      const base = (process.env.SITE_URL || `https://${req.headers.host || 'aplaca.onrender.com'}`).replace(/\/$/, '');
      await sendResetEmail(found.email, code, `${base}/entregar?reset=${encodeURIComponent(rawToken)}`);
      return send(res, 200, generic);
    }
    if (path === '/api/auth/reset-code' && method === 'POST') {
      const input = await body(req);
      const identifier = cleanText(input.identifier, 254);
      const email = normalizeEmail(identifier); const phone = normalizePhone(identifier);
      const code = cleanText(input.code, 12).replace(/\D/g, '');
      const target = store.users.find((item) => item.email === email || item.phone === phone);
      const reset = target && store.passwordResets.find((item) => item.userId === target.id && item.expiresAt > Date.now());
      if (!target || !reset || !reset.codeHash) return send(res, 400, { error: 'Código inválido ou expirado. Pede um novo código.' });
      if ((reset.attempts || 0) >= resetMaxAttempts) return send(res, 429, { error: 'Demasiadas tentativas. Pede um novo código.' });
      if (!validPassword(input.password)) return send(res, 400, { error: 'A palavra-passe precisa de pelo menos 11 caracteres.' });
      if (!code || tokenHash(code) !== reset.codeHash) {
        reset.attempts = (reset.attempts || 0) + 1;
        await saveStore(store);
        return send(res, 400, { error: 'Código inválido ou expirado. Pede um novo código.' });
      }
      const credentials = await hashPassword(input.password);
      target.passwordSalt = credentials.salt; target.passwordHash = credentials.hash;
      store.passwordResets = store.passwordResets.filter((item) => item.userId !== target.id);
      store.sessions = store.sessions.filter((item) => item.userId !== target.id);
      await saveStore(store); clearSessionCookie(req, res);
      return send(res, 200, { message: 'Palavra-passe alterada. Inicia sessão com a nova palavra-passe.' });
    }
    if (path === '/api/auth/reset' && method === 'POST') {
      const input = await body(req);
      const token = cleanText(input.token, 200);
      const reset = store.passwordResets.find((item) => item.tokenHash === tokenHash(token) && item.expiresAt > Date.now());
      if (!reset || !validPassword(input.password)) return send(res, 400, { error: 'Ligação inválida/expirada ou palavra-passe com menos de 11 caracteres.' });
      const target = store.users.find((item) => item.id === reset.userId);
      if (!target) return send(res, 400, { error: 'Não foi possível concluir a recuperação.' });
      const credentials = await hashPassword(input.password);
      target.passwordSalt = credentials.salt; target.passwordHash = credentials.hash;
      store.passwordResets = store.passwordResets.filter((item) => item.userId !== target.id);
      store.sessions = store.sessions.filter((item) => item.userId !== target.id);
      await saveStore(store); clearSessionCookie(req, res);
      return send(res, 200, { message: 'Palavra-passe alterada. Inicia sessão com a nova palavra-passe.' });
    }
    if (path === '/api/me/products' && method === 'GET') {
      if (!user) return send(res, 401, { error: 'Inicia sessão para ver os teus produtos.' });
      return send(res, 200, store.products.filter((product) => product.ownerId === user.id));
    }
    const ownerImageMatch = path.match(/^\/api\/me\/products\/([^/]+)\/images\/(\d+)$/);
    if (ownerImageMatch && method === 'DELETE') {
      if (!user) return send(res, 401, { error: 'Inicia sessão para alterar o teu produto.' });
      if (user.role !== 'user') return send(res, 403, { error: 'Esta ação é exclusiva do proprietário do produto.' });
      const product = store.products.find((item) => item.id === ownerImageMatch[1] && item.ownerId === user.id);
      if (!product) return send(res, 404, { error: 'Produto não encontrado.' });
      if (publishedProductStatuses.includes(product.status)) return send(res, 409, { error: 'Este produto já foi publicado. Envia um pedido de remoção à equipa APlaca.' });
      const images = productImageList(product);
      const index = Number(ownerImageMatch[2]);
      if (!Number.isInteger(index) || index < 0 || index >= images.length) return send(res, 400, { error: 'Fotografia inválida.' });
      if (images.length <= 1) return send(res, 400, { error: 'O produto precisa de pelo menos uma fotografia.' });
      images.splice(index, 1);
      product.images = images; product.image = images[0]; product.updatedAt = new Date().toISOString();
      await saveStore(store);
      return send(res, 200, product);
    }
    const ownerRemovalMatch = path.match(/^\/api\/me\/products\/([^/]+)\/images\/(\d+)\/removal-request$/);
    if (ownerRemovalMatch && method === 'POST') {
      if (!user) return send(res, 401, { error: 'Inicia sessão para pedir a remoção.' });
      if (user.role !== 'user') return send(res, 403, { error: 'Esta ação é exclusiva do proprietário do produto.' });
      const product = store.products.find((item) => item.id === ownerRemovalMatch[1] && item.ownerId === user.id);
      if (!product) return send(res, 404, { error: 'Produto não encontrado.' });
      if (!publishedProductStatuses.includes(product.status)) return send(res, 409, { error: 'O produto ainda não foi publicado. Podes remover a fotografia diretamente.' });
      const images = productImageList(product);
      const index = Number(ownerRemovalMatch[2]);
      if (!Number.isInteger(index) || index < 0 || index >= images.length) return send(res, 400, { error: 'Fotografia inválida.' });
      const hash = imageHash(images[index]);
      store.imageRemovalRequests ||= [];
      if (store.imageRemovalRequests.some((item) => item.productId === product.id && item.imageHash === hash && item.status === 'pendente')) {
        return send(res, 409, { error: 'Já existe um pedido pendente para esta fotografia.' });
      }
      const request = {
        id: randomUUID(), productId: product.id, productTitle: product.title, ownerId: product.ownerId, ownerName: product.ownerName,
        imageIndex: index, imageHash: hash, status: 'pendente', createdAt: new Date().toISOString(),
      };
      store.imageRemovalRequests.unshift(request);
      await saveStore(store);
      return send(res, 201, { request, message: 'Pedido de remoção enviado à equipa APlaca.' });
    }
    if (path === '/api/settings' && method === 'GET') {
      return send(res, 200, publicSettings(store));
    }
    if (path === '/api/products' && method === 'GET') {
      return send(res, 200, store.products.filter((p) => p.status === 'publicado'));
    }
    if (path === '/api/products' && method === 'POST') {
      if (!user) return send(res, 401, { error: 'Inicia sessão para publicar um produto.' });
      if (user.role !== 'user') return send(res, 403, { error: 'A publicação usa uma conta de cliente. Entra com a conta de utilizador ou abre o painel da equipa.' });
      const input = await body(req);
      const title = cleanText(input.title, 100);
      const location = cleanText(input.location, 100);
      const price = Number(input.price);
      if (!title || !location || !Number.isFinite(price) || price <= 0) {
        return send(res, 400, { error: 'Indica o produto, um preço válido e a localização.' });
      }
      const images = cleanImages(input);
      if (!images.length) return send(res, 400, { error: 'Inclui pelo menos uma fotografia válida do produto (JPEG, PNG ou WebP).' });
      const product = {
        id: randomUUID(), ownerId: user.id, title, description: cleanText(input.description, 1200),
        price, currency: 'AOA', location, ownerName: user.name, image: images[0], images,
        status: 'submetido', paymentConfirmed: false, deliveryConfirmed: false, featured: false,
        createdAt: new Date().toISOString(),
      };
      store.products.unshift(product);
      await saveStore(store);
      return send(res, 201, product);
    }
    if (path === '/api/interests' && method === 'POST') {
      if (!user || user.role !== 'user') return send(res, 401, { error: 'Inicia sessão para demonstrar interesse.' });
      const input = await body(req);
      const product = store.products.find((p) => p.id === input.productId && p.status === 'publicado');
      if (!product) return send(res, 404, { error: 'Produto indisponível.' });
      const existing = (store.interests || []).find((item) => item.productId === product.id && item.userId === user.id);
      if (existing) return send(res, 200, { interest: existing, duplicate: true, message: 'Já demonstraste interesse neste produto. A equipa APlaca vai contactar-te.' });
      const interest = { id: randomUUID(), productId: product.id, userId: user.id, name: user.name, createdAt: new Date().toISOString() };
      store.interests ||= [];
      store.interests.unshift(interest);
      await saveStore(store);
      return send(res, 201, { interest, message: 'Interesse enviado. Isto não conclui a venda.' });
    }
    if (path === '/api/leads' && method === 'POST') {
      const input = await body(req);
      const name = cleanText(input.name, 100);
      const phone = normalizePhone(input.phone);
      const email = normalizeEmail(input.email);
      const productNeed = cleanText(input.productNeed, 160);
      const category = cleanText(input.category, 80);
      const locality = cleanText(input.locality, 100);
      const location = locality ? `${locality}, Luanda` : 'Luanda';
      const targetPrice = input.targetPrice === '' || input.targetPrice == null ? null : Number(input.targetPrice);
      if (name.length < 2 || !/^\+?\d{7,15}$/.test(phone) || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || productNeed.length < 2 || !category || input.consent !== true || (targetPrice !== null && (!Number.isFinite(targetPrice) || targetPrice < 0))) {
        return send(res, 400, { error: 'Preenche nome, telefone, produto, categoria e aceita a autorização de contacto.' });
      }
      const lead = {
        id: randomUUID(), name, phone, email: email || null, productNeed, category,
        location, locality, province: 'Luanda', country: 'AO', currency: 'AOA', targetPrice,
        message: cleanText(input.message, 1000),
        keyword: cleanText(input.keyword || input.utmTerm, 180),
        source: cleanText(input.utmSource, 100) || 'direto',
        campaign: cleanText(input.utmCampaign, 160),
        consent: { accepted: true, version: 'lead-contact-v1', acceptedAt: new Date().toISOString() },
        status: 'novo', createdAt: new Date().toISOString(),
      };
      store.leads.unshift(lead);
      await saveStore(store);
      return send(res, 201, { id: lead.id, message: 'Pedido recebido. A equipa APlaca poderá contactar-te sobre este produto.' });
    }
    if (path.startsWith('/api/admin/')) {
      if (!user) return send(res, 401, { error: 'Entra com uma conta de administrador.' });
      if (user.role !== 'admin') return send(res, 403, { error: 'Esta área é exclusiva da equipa APlaca.' });
    }
    if (path === '/api/admin/settings' && method === 'GET') return send(res, 200, publicSettings(store));
    if (path === '/api/admin/settings' && method === 'POST') {
      const input = await body(req);
      const promoText = cleanText(input.promoText, 220).replace(/\s+/g, ' ');
      store.settings ||= {};
      store.settings.promoText = promoText || defaultPromoText;
      await saveStore(store);
      return send(res, 200, publicSettings(store));
    }
    if (path === '/api/admin/products' && method === 'GET') return send(res, 200, store.products);
    if (path === '/api/admin/image-removals' && method === 'GET') {
      const requests = (store.imageRemovalRequests || []).map((request) => {
        const product = store.products.find((item) => item.id === request.productId);
        const images = product ? productImageList(product) : [];
        const currentIndex = images.findIndex((image) => imageHash(image) === request.imageHash);
        return {
          ...request,
          productTitle: product?.title || request.productTitle || 'Produto removido',
          ownerName: product?.ownerName || request.ownerName || '',
          currentIndex: currentIndex >= 0 ? currentIndex : null,
          image: currentIndex >= 0 ? images[currentIndex] : null,
        };
      });
      return send(res, 200, requests);
    }
    const adminRemovalMatch = path.match(/^\/api\/admin\/image-removals\/([^/]+)\/(approve|reject)$/);
    if (adminRemovalMatch && method === 'POST') {
      const request = (store.imageRemovalRequests || []).find((item) => item.id === adminRemovalMatch[1]);
      if (!request) return send(res, 404, { error: 'Pedido de remoção não encontrado.' });
      if (request.status !== 'pendente') return send(res, 409, { error: 'Este pedido já foi resolvido.' });
      if (adminRemovalMatch[2] === 'reject') {
        request.status = 'recusada';
        request.resolvedAt = new Date().toISOString(); request.resolvedBy = user.id;
        await saveStore(store);
        return send(res, 200, { request });
      }
      const product = store.products.find((item) => item.id === request.productId);
      if (!product) {
        request.status = 'expirada';
        request.resolvedAt = new Date().toISOString(); request.resolvedBy = user.id;
        await saveStore(store);
        return send(res, 409, { error: 'O produto já não existe.' });
      }
      const images = productImageList(product);
      const index = images.findIndex((image) => imageHash(image) === request.imageHash);
      if (index < 0) {
        request.status = 'expirada';
        request.resolvedAt = new Date().toISOString(); request.resolvedBy = user.id;
        await saveStore(store);
        return send(res, 409, { error: 'A fotografia já não está no produto.' });
      }
      if (images.length <= 1) return send(res, 409, { error: 'O produto precisa de pelo menos uma fotografia.' });
      images.splice(index, 1);
      product.images = images; product.image = images[0]; product.updatedAt = new Date().toISOString();
      request.status = 'aprovada';
      request.resolvedAt = product.updatedAt; request.resolvedBy = user.id; request.removedAt = product.updatedAt;
      await saveStore(store);
      return send(res, 200, { request, product });
    }
    const adminDeleteMatch = path.match(/^\/api\/admin\/products\/([^/]+)$/);
    if (adminDeleteMatch && method === 'DELETE') {
      const index = store.products.findIndex((p) => p.id === adminDeleteMatch[1]);
      if (index < 0) return send(res, 404, { error: 'Produto não encontrado.' });
      store.products.splice(index, 1);
      store.interests = (store.interests || []).filter((item) => item.productId !== adminDeleteMatch[1]);
      await saveStore(store);
      return send(res, 200, { ok: true });
    }
    if (path === '/api/admin/interests' && method === 'GET') {
      const interests = (store.interests || []).map((interest) => {
        const product = store.products.find((item) => item.id === interest.productId);
        const buyer = store.users.find((item) => item.id === interest.userId);
        return {
          ...interest,
          name: interest.name || buyer?.name || '',
          productTitle: product?.title || 'Produto removido',
          productPrice: product?.price ?? null,
          productStatus: product?.status || null,
          userPhone: buyer?.phone || '',
          userEmail: buyer?.email || '',
        };
      });
      return send(res, 200, interests);
    }
    if (path === '/api/admin/leads' && method === 'GET') return send(res, 200, store.leads);
    const leadStatusMatch = path.match(/^\/api\/admin\/leads\/([^/]+)\/status$/);
    if (leadStatusMatch && method === 'POST') {
      const lead = store.leads.find((item) => item.id === leadStatusMatch[1]);
      if (!lead) return send(res, 404, { error: 'Pedido não encontrado.' });
      const input = await body(req);
      const statuses = ['novo', 'contactado', 'negociacao', 'convertido', 'sem_resposta', 'arquivado'];
      if (!statuses.includes(input.status)) return send(res, 400, { error: 'Estado do pedido inválido.' });
      lead.status = input.status;
      lead.updatedAt = new Date().toISOString();
      lead.updatedBy = user.id;
      await saveStore(store);
      return send(res, 200, lead);
    }
    if (path === '/api/admin/opportunities' && method === 'GET') return send(res, 200, store.opportunities);
    if (path === '/api/admin/opportunities' && method === 'POST') {
      const input = await body(req);
      const category = cleanText(input.category, 80);
      const location = cleanText(input.location, 120);
      const source = cleanText(input.source, 80);
      const demandLevel = cleanText(input.demandLevel, 20);
      const trend = cleanText(input.trend, 20);
      const signalVolume = input.signalVolume === '' || input.signalVolume == null ? null : Number(input.signalVolume);
      if (!category || !location || !source || !['baixo', 'medio', 'alto'].includes(demandLevel) || !['a_subir', 'estavel', 'a_descer'].includes(trend) || (signalVolume !== null && (!Number.isInteger(signalVolume) || signalVolume < 0))) {
        return send(res, 400, { error: 'Preenche categoria, localização, fonte e indicadores de procura válidos.' });
      }
      const opportunity = {
        id: randomUUID(), country: 'AO', countryName: 'Angola', currency: 'AOA',
        category, location, source, demandLevel, trend, signalVolume,
        details: cleanText(input.details, 1200), targetPrice: input.targetPrice === '' || input.targetPrice == null ? null : Number(input.targetPrice),
        status: 'detetada', createdBy: user.id, createdAt: new Date().toISOString(),
      };
      if (opportunity.targetPrice !== null && (!Number.isFinite(opportunity.targetPrice) || opportunity.targetPrice < 0)) return send(res, 400, { error: 'O preço-alvo deve ser um valor válido em kwanzas.' });
      store.opportunities.unshift(opportunity);
      await saveStore(store);
      return send(res, 201, opportunity);
    }

    const opportunityStatusMatch = path.match(/^\/api\/admin\/opportunities\/([^/]+)\/status$/);
    if (opportunityStatusMatch && method === 'POST') {
      const opportunity = store.opportunities.find((item) => item.id === opportunityStatusMatch[1]);
      if (!opportunity) return send(res, 404, { error: 'Oportunidade não encontrada.' });
      const input = await body(req);
      const allowedStatuses = ['detetada', 'em_validacao', 'aprovada', 'a_procurar_produto', 'anuncio_ativo', 'convertida', 'arquivada'];
      if (!allowedStatuses.includes(input.status)) return send(res, 400, { error: 'Estado de oportunidade inválido.' });
      opportunity.status = input.status;
      opportunity.updatedAt = new Date().toISOString();
      opportunity.updatedBy = user.id;
      await saveStore(store);
      return send(res, 200, opportunity);
    }

    const adminMatch = path.match(/^\/api\/admin\/products\/([^/]+)\/(publish|payment|delivery|complete|feature)$/);
    if (adminMatch && method === 'POST') {
      const product = store.products.find((p) => p.id === adminMatch[1]);
      if (!product) return send(res, 404, { error: 'Produto não encontrado.' });
      const action = adminMatch[2];
      if (action === 'publish') {
        if (product.status !== 'submetido') return send(res, 409, { error: 'Só produtos submetidos podem ser publicados.' });
        product.status = 'publicado';
      } else {
        if (product.status === 'vendido') return send(res, 409, { error: 'A venda já foi concluída. Este produto está num estado final.' });
        if (product.status !== 'publicado') return send(res, 409, { error: 'Esta ação só está disponível para produtos publicados.' });
        if (action === 'feature') {
          const input = await body(req);
          if (typeof input.featured !== 'boolean') return send(res, 400, { error: 'Indica se o produto deve estar em destaque.' });
          if (product.featured === input.featured) return send(res, 409, { error: input.featured ? 'O produto já está em destaque.' : 'O produto já não está em destaque.' });
          product.featured = input.featured;
        } else if (action === 'payment') {
          if (product.paymentConfirmed) return send(res, 409, { error: 'O pagamento já foi confirmado.' });
          product.paymentConfirmed = true;
          product.paymentConfirmedAt = new Date().toISOString();
        } else if (action === 'delivery') {
          if (product.deliveryConfirmed) return send(res, 409, { error: 'A entrega já foi confirmada.' });
          product.deliveryConfirmed = true;
          product.deliveryConfirmedAt = new Date().toISOString();
        } else {
          if (!product.paymentConfirmed || !product.deliveryConfirmed) {
            return send(res, 409, { error: 'A venda exige pagamento e entrega confirmados.' });
          }
          product.status = 'vendido';
          product.soldAt = new Date().toISOString();
        }
      }
      product.updatedAt = new Date().toISOString();
      await saveStore(store);
      return send(res, 200, product);
    }

    const staticFiles = {
      '/': join(root, 'mobile', 'index.html'),
      '/index.html': join(root, 'mobile', 'index.html'),
      '/app.js': join(root, 'mobile', 'app.js'),
      '/native.js': join(root, 'mobile', 'native.js'),
      '/home.js': join(root, 'mobile', 'home.js'),
      '/install.js': join(root, 'mobile', 'install.js'),
      '/entregar': join(root, 'mobile', 'entregar.html'),
      '/entregar.html': join(root, 'mobile', 'entregar.html'),
      '/entregar/': join(root, 'mobile', 'entregar.html'),
      '/entregar/index.html': join(root, 'mobile', 'entregar.html'),
      '/entregar.js': join(root, 'mobile', 'entregar.js'),
      '/produtos': join(root, 'mobile', 'produtos.html'),
      '/produtos.html': join(root, 'mobile', 'produtos.html'),
      '/produtos/': join(root, 'mobile', 'produtos.html'),
      '/produtos/index.html': join(root, 'mobile', 'produtos.html'),
      '/produtos.js': join(root, 'mobile', 'produtos.js'),
      '/styles.css': join(root, 'mobile', 'styles.css'),
      '/manifest.webmanifest': join(root, 'mobile', 'manifest.webmanifest'),
      '/sw.js': join(root, 'mobile', 'sw.js'),
      '/logo.svg': join(root, 'mobile', 'logo.svg'),
      '/logo-icon.svg': join(root, 'mobile', 'logo-icon.svg'),
      '/logo.png': join(root, 'mobile', 'logo.png'),
      '/icon-192.png': join(root, 'mobile', 'icon-192.png'),
      '/icon-512.png': join(root, 'mobile', 'icon-512.png'),
      '/icon-maskable-512.png': join(root, 'mobile', 'icon-maskable-512.png'),
      '/apple-touch-icon.png': join(root, 'mobile', 'apple-touch-icon.png'),
      '/admin': join(root, 'admin', 'index.html'),
      '/admin/': join(root, 'admin', 'index.html'),
      '/admin/index.html': join(root, 'admin', 'index.html'),
      '/admin/admin.js': join(root, 'admin', 'admin.js'),
    };
    const file = staticFiles[path];
    if (file && method === 'GET') {
      const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
      const type = types[extname(file)] || 'application/octet-stream';
      const content = extname(file) === '.png' ? await readFile(file) : await readFile(file, 'utf8');
      return send(res, 200, content, type);
    }
    return send(res, 404, { error: 'Não encontrado.' });
  } catch (error) {
    success = false;
    const status = error.status || (error instanceof SyntaxError ? 400 : 500);
    return send(res, status, { error: status === 400 ? 'Pedido JSON inválido.' : status === 413 ? 'O pedido é demasiado grande.' : 'Erro interno.' });
  } finally {
    await finishStore(store, success);
  }
}

const server = createServer(handleRequest);

if (process.env.VENDE_STORAGE !== 'netlify') {
  const host = process.env.HOST || (process.env.RENDER ? '0.0.0.0' : '127.0.0.1');
  server.listen(port, host, () => {
    console.log(`APlaca: http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}  |  Admin: http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}/admin`);
  });
}

export { handleRequest };

