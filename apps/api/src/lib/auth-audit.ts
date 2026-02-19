import type { AuthEventType, AuthAuditEvent } from "@fennec/types";
import { tracer } from "./telemetry";
import { SpanStatusCode } from "@opentelemetry/api";

// In-memory audit log store (production would use a persistent store)
const auditLog: AuthAuditEvent[] = [];

const RETENTION_DAYS = 90;
const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000;

export function emitAuthEvent(event: AuthAuditEvent): void {
  auditLog.push(event);

  // Emit as OTel span for observability pipeline integration
  const span = tracer.startSpan(`auth.audit.${event.eventType}`);
  span.setAttribute("fennec.auth.event_type", event.eventType);
  span.setAttribute("fennec.auth.outcome", event.outcome);
  if (event.actorId) span.setAttribute("fennec.auth.actor_id", event.actorId);
  if (event.tokenType)
    span.setAttribute("fennec.auth.token_type", event.tokenType);
  if (event.workspaceId)
    span.setAttribute("fennec.workspace.id", event.workspaceId);
  span.setAttribute("fennec.auth.resource", event.resource);
  if (event.ip) span.setAttribute("net.peer.ip", event.ip);
  if (event.userAgent) span.setAttribute("http.user_agent", event.userAgent);
  span.setStatus({ code: SpanStatusCode.OK });
  span.end();
}

export function buildAuthEvent(
  eventType: AuthEventType,
  params: {
    actorId?: string | null;
    tokenType?: string | null;
    workspaceId?: string | null;
    resource: string;
    outcome: "success" | "failure";
    ip?: string | null;
    userAgent?: string | null;
  },
): AuthAuditEvent {
  return {
    eventType,
    actorId: params.actorId ?? null,
    tokenType: params.tokenType ?? null,
    workspaceId: params.workspaceId ?? null,
    resource: params.resource,
    outcome: params.outcome,
    timestamp: new Date().toISOString(),
    ip: params.ip ?? null,
    userAgent: params.userAgent ?? null,
  };
}

export interface AuditLogQuery {
  actorId?: string;
  eventType?: AuthEventType;
  workspaceId?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export function queryAuditLog(query: AuditLogQuery): {
  data: AuthAuditEvent[];
  total: number;
} {
  // Purge entries older than retention period
  const cutoff = Date.now() - RETENTION_MS;
  while (
    auditLog.length > 0 &&
    new Date(auditLog[0].timestamp).getTime() < cutoff
  ) {
    auditLog.shift();
  }

  let filtered = auditLog;

  if (query.actorId) {
    filtered = filtered.filter((e) => e.actorId === query.actorId);
  }
  if (query.eventType) {
    filtered = filtered.filter((e) => e.eventType === query.eventType);
  }
  if (query.workspaceId) {
    filtered = filtered.filter((e) => e.workspaceId === query.workspaceId);
  }
  if (query.from) {
    const fromTime = new Date(query.from).getTime();
    filtered = filtered.filter(
      (e) => new Date(e.timestamp).getTime() >= fromTime,
    );
  }
  if (query.to) {
    const toTime = new Date(query.to).getTime();
    filtered = filtered.filter(
      (e) => new Date(e.timestamp).getTime() <= toTime,
    );
  }

  const total = filtered.length;
  const offset = query.offset ?? 0;
  const limit = query.limit ?? 50;
  const data = filtered.slice(offset, offset + limit);

  return { data, total };
}
