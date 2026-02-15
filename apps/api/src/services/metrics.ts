/**
 * In-memory metrics collection service.
 * Tracks counters, gauges, and histograms for system observability.
 * Exposes data via getMetricsSummary() and formatPrometheus().
 */

type MetricType = "counter" | "gauge" | "histogram";

interface MetricEntry {
  type: MetricType;
  help: string;
  value: number;
  // histogram-specific
  buckets?: Map<number, number>;
  sum?: number;
  count?: number;
}

class MetricsCollector {
  private metrics = new Map<string, MetricEntry>();

  private ensure(name: string, type: MetricType, help: string): MetricEntry {
    let m = this.metrics.get(name);
    if (!m) {
      m = {
        type,
        help,
        value: 0,
        ...(type === "histogram" && {
          buckets: new Map<number, number>(),
          sum: 0,
          count: 0,
        }),
      };
      this.metrics.set(name, m);
    }
    return m;
  }

  inc(name: string, help: string, amount = 1) {
    const m = this.ensure(name, "counter", help);
    m.value += amount;
  }

  gauge(name: string, help: string, value: number) {
    const m = this.ensure(name, "gauge", help);
    m.value = value;
  }

  gaugeInc(name: string, help: string, amount = 1) {
    const m = this.ensure(name, "gauge", help);
    m.value += amount;
  }

  gaugeDec(name: string, help: string, amount = 1) {
    const m = this.ensure(name, "gauge", help);
    m.value -= amount;
  }

  observe(name: string, help: string, value: number) {
    const m = this.ensure(name, "histogram", help);
    m.sum = (m.sum ?? 0) + value;
    m.count = (m.count ?? 0) + 1;
    // Update buckets: 50ms, 100ms, 250ms, 500ms, 1s, 2.5s, 5s, 10s
    const boundaries = [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];
    if (!m.buckets) m.buckets = new Map();
    for (const b of boundaries) {
      if (value <= b) {
        m.buckets.set(b, (m.buckets.get(b) ?? 0) + 1);
      }
    }
  }

  /** Plain object summary for JSON endpoints */
  getSummary(): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const [name, m] of this.metrics) {
      if (m.type === "histogram") {
        result[name] = {
          type: m.type,
          count: m.count,
          sum: m.sum,
          avg: m.count ? (m.sum ?? 0) / m.count : 0,
        };
      } else {
        result[name] = { type: m.type, value: m.value };
      }
    }
    return result;
  }

  /** Prometheus text exposition format */
  formatPrometheus(): string {
    const lines: string[] = [];
    for (const [name, m] of this.metrics) {
      lines.push(`# HELP ${name} ${m.help}`);
      lines.push(`# TYPE ${name} ${m.type}`);
      if (m.type === "histogram") {
        const boundaries = [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];
        let cumulative = 0;
        for (const b of boundaries) {
          cumulative += m.buckets?.get(b) ?? 0;
          lines.push(`${name}_bucket{le="${b}"} ${cumulative}`);
        }
        lines.push(`${name}_bucket{le="+Inf"} ${m.count ?? 0}`);
        lines.push(`${name}_sum ${m.sum ?? 0}`);
        lines.push(`${name}_count ${m.count ?? 0}`);
      } else {
        lines.push(`${name} ${m.value}`);
      }
    }
    return lines.join("\n") + "\n";
  }
}

// Singleton
let _collector: MetricsCollector | null = null;

export function getMetrics(): MetricsCollector {
  if (!_collector) {
    _collector = new MetricsCollector();
  }
  return _collector;
}

export type { MetricsCollector };
