export type ServiceName = "api" | "execution" | "worker" | "gateway";

const SERVICE_ENV_MAP: Record<ServiceName, string> = {
  api: "API_URL",
  execution: "EXECUTION_ENGINE_URL",
  worker: "WORKER_URL",
  gateway: "GATEWAY_URL",
};

const SERVICE_DEFAULTS: Record<ServiceName, string> = {
  api: "http://localhost:8889/api",
  execution: "http://localhost:8891",
  worker: "http://localhost:8892",
  gateway: "http://localhost:8890",
};

/**
 * Get the URL for a Fennec service.
 *
 * In production, reads from environment variables.
 * In development, falls back to localhost defaults.
 *
 * @throws {Error} if the env var is not set and NODE_ENV=production
 */
export function getServiceUrl(service: ServiceName): string {
  const envVar = SERVICE_ENV_MAP[service];
  const value = process.env[envVar];

  if (value) return value;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      `[service-registry] ${envVar} is required in production but not set`,
    );
  }

  return SERVICE_DEFAULTS[service];
}

/**
 * Validate that all required service URLs are available.
 * Call at startup to fail fast.
 *
 * @param services - The service names this process needs to communicate with
 * @throws {Error} listing all missing env vars
 */
export function validateServiceUrls(services: ServiceName[]): void {
  const missing: string[] = [];

  for (const service of services) {
    const envVar = SERVICE_ENV_MAP[service];
    if (!process.env[envVar] && process.env.NODE_ENV === "production") {
      missing.push(envVar);
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `[service-registry] Missing required service URLs: ${missing.join(", ")}`,
    );
  }
}
