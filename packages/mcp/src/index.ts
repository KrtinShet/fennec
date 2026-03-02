#!/usr/bin/env node

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createFennecMCPServer } from "./server.js";

const daemonUrl = process.env["FENNEC_DAEMON_URL"] ?? "http://localhost:4567";
const authToken = process.env["FENNEC_AUTH_TOKEN"] ?? undefined;

const { server } = createFennecMCPServer({ daemonUrl, authToken });

const transport = new StdioServerTransport();
await server.connect(transport);
