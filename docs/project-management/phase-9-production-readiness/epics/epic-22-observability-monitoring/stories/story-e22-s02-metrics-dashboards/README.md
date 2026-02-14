# E22-S02: Metrics & Dashboards

## Description

Track key operational metrics (active sandboxes, thread throughput, agent success rate, execution time), set up a monitoring dashboard for visualization, create alerting rules for anomalies, and display system health in an admin panel.

## Sprint

SPR-11 (Week 21 Day 2-4)

## Dependencies

- E22-S01 (Logging & Error Tracking) -- logging infrastructure must be in place

## Deliverables

- Metrics collection for key operational indicators
- Monitoring dashboard (Grafana or similar)
- Alerting rules for error rates, sandbox failures, and API latency
- Admin panel system health display

## Files Modified/Created

- `apps/api/src/middleware/metrics.ts` (metrics collection middleware)
- `apps/api/src/services/metrics-service.ts`
- `apps/api/src/routes/admin.ts` (admin panel routes)
- `apps/web/src/components/admin/system-health.tsx`
- `docker-compose.yml` (add Grafana/Prometheus if self-hosted)
