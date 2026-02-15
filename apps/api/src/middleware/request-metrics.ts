import { createMiddleware } from "hono/factory";
import { getMetrics } from "../services/metrics";

/**
 * Middleware that records per-request metrics:
 * - fennec_api_requests_total (counter)
 * - fennec_api_request_duration_seconds (histogram)
 * - fennec_api_errors_total (counter, for 4xx/5xx)
 * - fennec_api_active_requests (gauge)
 */
export const requestMetrics = createMiddleware(async (c, next) => {
  const metrics = getMetrics();
  const start = Date.now();

  metrics.gaugeInc(
    "fennec_api_active_requests",
    "Currently in-flight API requests",
  );

  await next();

  const durationSec = (Date.now() - start) / 1000;
  const status = c.res.status;

  metrics.inc("fennec_api_requests_total", "Total API requests processed");

  metrics.observe(
    "fennec_api_request_duration_seconds",
    "API request duration in seconds",
    durationSec,
  );

  if (status >= 400) {
    metrics.inc(
      "fennec_api_errors_total",
      "Total API error responses (4xx/5xx)",
    );
  }

  metrics.gaugeDec(
    "fennec_api_active_requests",
    "Currently in-flight API requests",
  );
});
