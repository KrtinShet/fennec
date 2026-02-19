import { serve } from "@hono/node-server";
import { createApp } from "./app";

const GATEWAY_PORT = parseInt(process.env.GATEWAY_PORT ?? "8890", 10);

const app = createApp();

serve(
  {
    fetch: app.fetch,
    port: GATEWAY_PORT,
  },
  (info) => {
    console.log(
      `[gateway] Daemon gateway running on http://localhost:${info.port}`,
    );
  },
);
