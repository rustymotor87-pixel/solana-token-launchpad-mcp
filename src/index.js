#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer, AGENT_URL, PACKAGE_NAME } from './server.js';

const server = createServer();
const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`${PACKAGE_NAME} stdio server listening (agent: ${AGENT_URL})`);
