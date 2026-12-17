process.env.VENDE_STORAGE = 'netlify';
const { handleRequest } = await import('../../backend/server.mjs');

export default async function api(request) {
  const url = new URL(request.url);
  const incoming = {
    method: request.method,
    url: `${url.pathname}${url.search}`,
    headers: Object.fromEntries(request.headers.entries()),
    socket: { encrypted: url.protocol === 'https:' },
    async *[Symbol.asyncIterator]() {
      if (!request.body) return;
      const payload = Buffer.from(await request.arrayBuffer());
      if (payload.length) yield payload;
    },
  };

  let status = 200;
  let responseBody = null;
  const responseHeaders = new Headers();
  const outgoing = {
    setHeader(name, value) { responseHeaders.set(name, value); },
    writeHead(code, headers = {}) {
      status = code;
      for (const [name, value] of Object.entries(headers)) responseHeaders.set(name, value);
      return outgoing;
    },
    end(value = null) { responseBody = value; },
  };

  try {
    await handleRequest(incoming, outgoing);
    return new Response(responseBody, { status, headers: responseHeaders });
  } catch {
    return Response.json({ error: 'Erro interno.' }, { status: 500 });
  }
}

export const config = { path: '/api/*' };
