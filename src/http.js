#!/usr/bin/env node
// Streamable HTTP MCP transport (no auth, no keys). Default: 127.0.0.1:8932/mcp
import { createServer as createHttpServer } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createServer, PACKAGE_NAME } from './server.js';

const HOST = process.env.MCP_HTTP_HOST || '127.0.0.1';
const PORT = Number(process.env.MCP_HTTP_PORT || 8932);
const PATH = process.env.MCP_HTTP_PATH || '/mcp';

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  if (!chunks.length) return undefined;
  const raw = Buffer.concat(chunks).toString();
  if (!raw) return undefined;
  return JSON.parse(raw);
}

const http = createHttpServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, mcp-session-id, MCP-Protocol-Version');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, service: PACKAGE_NAME, transport: 'streamable-http', path: PATH }));
    return;
  }
  if (url.pathname !== PATH) {
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'not_found', hint: `POST ${PATH} for MCP` }));
    return;
  }
  const mcp = createServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  transport.onerror = (e) => console.error('mcp transport error', e?.message || e);
  try {
    const body = await readBody(req);
    await mcp.connect(transport);
    await transport.handleRequest(req, res, body);
  } catch (e) {
    console.error('mcp request error', e?.message || e);
    if (!res.headersSent) {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'internal_error' }));
    }
  } finally {
    try { await transport.close(); } catch {}
  }
});

http.listen(PORT, HOST, () => {
  console.error(`${PACKAGE_NAME} http on http://${HOST}:${PORT}${PATH}`);
});
