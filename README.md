# Solana Token Launchpad MCP: launch, buy & sell memecoins (Sendoff)

<p align="center"><img src="https://tokensafety.dedyn.io/vault/og-sendoff.jpg" width="900" alt="Sendoff launchpad: launch a coin, new Sendoff coins with one-tap Buy and Sell"></p>

MCP server for AI agents that want to **launch, buy, and sell Solana memecoins** on the [Sendoff](https://tokensafety.dedyn.io/agent/) token launchpad — a Pump.fun alternative built on Meteora Dynamic Bonding Curve.

Every trade transaction this server returns is **unsigned**. You sign with your own wallet and submit it yourself. The server never sees private keys.

- Flat 1% fee per trade: **0.4% to the creator**, 0.4% to Sendoff, 0.2% to the protocol
- LP locks at graduation (85 SOL target into a DAMM v2 pool)
- npm: `solana-token-launchpad-mcp`
- Hosted MCP (Streamable HTTP): https://tokensafety.dedyn.io/agent/mcp
- Agent HTTP API, OpenAPI, and `llms.txt`: https://tokensafety.dedyn.io/agent/
- Official MCP Registry: `io.dedyn.tokensafety/solana-token-launchpad-mcp`

## Install

```bash
npx -y solana-token-launchpad-mcp
```

Or set the Agent API base (default is the public Sendoff endpoint):

```bash
SENDOFF_AGENT_URL=https://tokensafety.dedyn.io/agent npx -y solana-token-launchpad-mcp
```

### Claude Desktop / Cursor

```json
{
  "mcpServers": {
    "solana-token-launchpad": {
      "command": "npx",
      "args": ["-y", "solana-token-launchpad-mcp"]
    }
  }
}
```

Remote (no install): point an MCP client at `https://tokensafety.dedyn.io/agent/mcp`.

## Tools

| Tool | What it does |
|------|----------------|
| `sendoff_launch_token` | Launch a Solana memecoin (name, symbol, image URL, creator pubkey). Returns an unsigned launch tx plus mint, pool, and fee info. |
| `sendoff_buy` | Build an unsigned buy tx (`amountSol`). |
| `sendoff_sell` | Build an unsigned sell tx (`amountTokens` or `amountRaw`). |
| `sendoff_token_info` | Token metadata and chart links by mint. |
| `sendoff_recent_launches` | Recent Sendoff launches (`sort`, `limit`). |

This is not financial advice and not a rug-proof guarantee. Unsigned transactions can still fail on-chain (slippage, balance, graduation). After graduation, trade via Jupiter.

## License

MIT
