import {
  BasicTracerProvider,
  BatchSpanProcessor,
  SimpleSpanProcessor,
} from "@opentelemetry/sdk-trace-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { trace, SpanStatusCode, type Tracer } from "@opentelemetry/api";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { ATTR_SERVICE_NAME } from "@opentelemetry/semantic-conventions";

let provider: BasicTracerProvider | undefined;

export function initTelemetry(): void {
  const endpoint =
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? "http://localhost:4318";
  const serviceName = process.env.OTEL_SERVICE_NAME ?? "fennec-daemon";

  const exporter = new OTLPTraceExporter({
    url: `${endpoint}/v1/traces`,
  });

  const SpanProcessor =
    process.env.NODE_ENV === "test" ? SimpleSpanProcessor : BatchSpanProcessor;

  provider = new BasicTracerProvider({
    resource: resourceFromAttributes({
      [ATTR_SERVICE_NAME]: serviceName,
    }),
    spanProcessors: [new SpanProcessor(exporter)],
  });

  trace.setGlobalTracerProvider(provider);
  console.log(`[telemetry] OpenTelemetry initialized (service=${serviceName})`);
}

export const tracer: Tracer = trace.getTracer("fennec-daemon");

export async function withSpan<T>(
  name: string,
  fn: () => T | Promise<T>,
): Promise<T> {
  return tracer.startActiveSpan(name, async (span) => {
    try {
      const result = await fn();
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (err) {
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: err instanceof Error ? err.message : String(err),
      });
      span.recordException(err as Error);
      throw err;
    } finally {
      span.end();
    }
  });
}
