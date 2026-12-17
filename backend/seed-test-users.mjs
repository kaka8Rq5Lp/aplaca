import { readFile, writeFile, rename } from 'node:fs/promises';
import { randomBytes, randomUUID, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

if (process.env.NODE_ENV === 'production') throw new Error('Recusado: não criar contas de teste em produção.');
const scrypt = promisify(scryptCallback);
const base = dirname(fileURLToPath(import.meta.url));
const dbPath = join(base, 'database', 'data.json');
const data = JSON.parse(await readFile(dbPath, 'utf8'));
data.products ||= []; data.interests ||= []; data.users ||= []; data.sessions ||= []; data.passwordResets ||= [];
const specs = [
  { name: 'Teste Vendedor', phone: '+244900000101', email: 'vendedor.teste@vende.local', role: 'user' },
  { name: 'Teste Comprador', phone: '+244900000102', email: 'comprador.teste@vende.local', role: 'user' },
  { name: 'Admin de Teste', phone: '+244900000103', email: 'admin.teste@vende.local', role: 'admin' },
];
for (const spec of specs) {
  if (data.users.some((user) => user.email === spec.email || user.phone === spec.phone)) {
    throw new Error(`Já existe uma conta com ${spec.email} ou ${spec.phone}; nada foi alterado.`);
  }
}
const credentials = [];
for (const spec of specs) {
  const password = randomBytes(18).toString('base64url');
  const salt = randomBytes(16).toString('hex');
  const passwordHash = Buffer.from(await scrypt(password, salt, 64)).toString('hex');
  data.users.push({ id: randomUUID(), ...spec, passwordSalt: salt, passwordHash, testOnly: true, createdAt: new Date().toISOString() });
  credentials.push({ role: spec.role, email: spec.email, phone: spec.phone, password });
}
const temp = `${dbPath}.tmp`;
await writeFile(temp, JSON.stringify(data, null, 2), 'utf8');
await rename(temp, dbPath);
console.log(JSON.stringify(credentials, null, 2));
