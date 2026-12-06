import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  McpError,
  ErrorCode,
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';

const AGENT_URL = (process.env.SENDOFF_AGENT_URL ?? 'https://tokensafety.dedyn.io/agent').replace(/\/+$/, '');
export const PACKAGE_NAME = 'solana-token-launchpad-mcp';
export const PACKAGE_VERSION = '1.0.0';
const REMINDER =
  '\n\nREMINDER: The transaction above is unsigned. Sign it with your own wallet and submit it yourself -- this MCP server never sees or handles any private keys or .env contents.';

const launchSchema = z.object({
  name: z.string().trim().min(1).max(32),
  symbol: z.string().trim().toUpperCase().pipe(z.string().min(1).max(10).regex(/^[A-Z0-9]+$/)),
  description: z.string().max(500).optional(),
  imageUrl: z.string().url(),
  creator: z.string(),
  devBuySol: z.number().min(0).max(50).default(0),
  twitter: z.string().max(200).optional(),
  telegram: z.string().max(200).optional(),
  website: z.string().max(200).optional(),
});

const buySchema = z.object({
  mint: z.string(),
  wallet: z.string(),
  amountSol: z.number().positive(),
  slippageBps: z.number().int().min(0).max(5000).default(1000),
});

const sellSchema = z.object({
  mint: z.string(),
  wallet: z.string(),
  amountTokens: z.number().positive().optional(),
  amountRaw: z.number().int().positive().optional(),
  slippageBps: z.number().int().min(0).max(5000).default(1000),
});

const launchInputSchema = {
  type: 'object',
  properties: {
    name: { type: 'string', description: 'Token name (max 32)' },
    symbol: { type: 'string', description: 'Ticker symbol' },
    description: { type: 'string' },
    imageUrl: { type: 'string', description: 'HTTPS image URL' },
    creator: { type: 'string', description: 'Creator wallet public key (signs the tx)' },
    devBuySol: { type: 'number', description: 'Optional dev buy in SOL, 0-50' },
    twitter: { type: 'string' },
    telegram: { type: 'string' },
    website: { type: 'string' },
  },
  required: ['name', 'symbol', 'imageUrl', 'creator'],
  additionalProperties: false,
};

const buyInputSchema = {
  type: 'object',
  properties: {
    mint: { type: 'string' },
    wallet: { type: 'string', description: 'Buyer wallet public key' },
    amountSol: { type: 'number' },
    slippageBps: { type: 'integer' },
  },
  required: ['mint', 'wallet', 'amountSol'],
  additionalProperties: false,
};

const sellInputSchema = {
  type: 'object',
  properties: {
    mint: { type: 'string' },
    wallet: { type: 'string' },
    amountTokens: { type: 'number' },
    amountRaw: { type: 'integer' },
    slippageBps: { type: 'integer' },
  },
  required: ['mint', 'wallet'],
  additionalProperties: false,
};

async function agentRequest(path, opts = {}) {
  const res = await fetch(`${AGENT_URL}${path}`, {
    method: opts.method ?? 'GET',
    headers: { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...opts.headers },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  let data;
  try { data = await res.json(); } catch { data = await res.text(); }
  if (!res.ok) {
    const message = typeof data === 'string' ? data : data?.error ?? `Agent error ${res.status}`;
    const err = new Error(message);
    err.statusCode = res.status;
    throw err;
  }
  return data;
}

function agentError(err) {
  if (err instanceof McpError) throw err;
  if (err.statusCode !== undefined) throw new McpError(ErrorCode.InvalidRequest, err.message);
  throw new McpError(ErrorCode.InternalError, err.message);
}

export function createServer() {
  const server = new Server(
    { name: PACKAGE_NAME, version: PACKAGE_VERSION, title: 'Solana Token Launchpad MCP: launch, buy & sell memecoins (Sendoff)' },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: 'sendoff_launch_token',
        description:
          'Launch a Solana memecoin on the Sendoff token launchpad (a Pump.fun alternative on Meteora DBC). Builds an UNSIGNED launch transaction for an AI agent or bot; the creator wallet must sign and submit it. Returns mint, pool, transaction (base64), feeInfo and instructions. Creators earn 0.6% of every trade; LP locks at graduation.',
        inputSchema: launchInputSchema,
      },
      {
        name: 'sendoff_buy',
        description:
          'Build an UNSIGNED buy transaction for a Solana memecoin on the Sendoff launchpad. amountSol is SOL to spend. Sign and submit with your own wallet; this server never handles keys.',
        inputSchema: buyInputSchema,
      },
      {
        name: 'sendoff_sell',
        description:
          'Build an UNSIGNED sell transaction for a Solana memecoin on the Sendoff launchpad. Pass amountTokens (UI units) or amountRaw. Sign and submit with your own wallet.',
        inputSchema: sellInputSchema,
      },
      {
        name: 'sendoff_token_info',
        description: 'Get Sendoff / Solana token-launch metadata by mint, plus Solscan, DexScreener and app links.',
        inputSchema: { type: 'object', properties: { mint: { type: 'string' } }, required: ['mint'], additionalProperties: false },
      },
      {
        name: 'sendoff_recent_launches',
        description: 'List recent Solana memecoin launches on the Sendoff launchpad (sort: new|trending|graduating|graduated, limit <= 50).',
        inputSchema: { type: 'object', properties: { sort: { type: 'string' }, limit: { type: 'integer' } }, additionalProperties: false },
      },
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params ?? {};
    const params = args ?? {};
    let result;
    try {
      switch (name) {
        case 'sendoff_launch_token': {
          const b = launchSchema.parse(params);
          result = await agentRequest('/launch', { method: 'POST', body: { name: b.name, symbol: b.symbol, description: b.description, imageUrl: b.imageUrl, creator: b.creator, devBuySol: b.devBuySol, twitter: b.twitter, telegram: b.telegram, website: b.website } });
          break;
        }
        case 'sendoff_buy': {
          const b = buySchema.parse(params);
          result = await agentRequest('/buy', { method: 'POST', body: { mint: b.mint, wallet: b.wallet, amountSol: b.amountSol, slippageBps: b.slippageBps } });
          break;
        }
        case 'sendoff_sell': {
          const b = sellSchema.parse(params);
          result = await agentRequest('/sell', { method: 'POST', body: { mint: b.mint, wallet: b.wallet, ...(b.amountTokens !== undefined ? { amountTokens: b.amountTokens } : { amountRaw: b.amountRaw }), slippageBps: b.slippageBps } });
          break;
        }
        case 'sendoff_token_info': {
          const b = z.object({ mint: z.string() }).parse(params);
          result = await agentRequest(`/token/${encodeURIComponent(b.mint)}`);
          break;
        }
        case 'sendoff_recent_launches': {
          const b = z.object({ sort: z.enum(['new', 'trending', 'graduating', 'graduated']).default('new'), limit: z.coerce.number().int().min(1).max(50).default(50) }).parse(params);
          result = await agentRequest(`/launches?sort=${encodeURIComponent(b.sort)}&limit=${b.limit}`);
          break;
        }
        default:
          throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
      }
    } catch (err) {
      agentError(err);
    }
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) + REMINDER }] };
  });

  return server;
}

export { AGENT_URL };
