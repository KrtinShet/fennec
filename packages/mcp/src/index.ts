#!/usr/bin/env node

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createFennecMCPServer } from "./server.js";

const daemonUrl = process.env["FENNEC_DAEMON_URL"] ?? "http://localhost:4567";

const { server } = createFennecMCPServer({ daemonUrl });

const transport = new StdioServerTransport();
await server.connect(transport);
