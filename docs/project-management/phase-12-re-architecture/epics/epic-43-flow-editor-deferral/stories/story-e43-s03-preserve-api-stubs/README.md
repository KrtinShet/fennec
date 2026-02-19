# E43-S03 - Preserve API Stubs

## Overview

- Epic: [E43 - Flow Editor Strategic Deferral](../../README.md)
- Sprint: SPR-24
- Status: Planned

## Goal

Keep flow-related API route definitions in place but replace their implementations with 501 Not Implemented responses. This preserves the API surface for future implementation while clearly signaling that the feature is deferred.

## Deliverables

- Flow API routes respond with 501 Not Implemented and a descriptive message
- Route definitions remain in place (not deleted) for future reference
- Response body includes a link to the ADR explaining the deferral
- Existing flow service logic is removed (only stub routes remain)

## Dependencies

- E43-S01 (Rationale Documentation) — ADR link is included in 501 response

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
