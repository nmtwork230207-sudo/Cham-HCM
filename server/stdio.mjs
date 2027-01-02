import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { settings } from './config.mjs';
import { storage } from './storage.mjs';
import { editorial, seed } from './content.mjs';
import { createMcp } from './mcp.mjs';

// stdout belongs exclusively to the MCP transport. Diagnostics go to stderr.
const store=await storage(settings(),seed);
const server=createMcp(editorial(store));
let closed=false;
function close(){if(!closed){closed=true;store.close();}}
server.server.onclose=close;
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{await server.close();close();});
await server.connect(new StdioServerTransport());
