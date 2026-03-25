# Phase 1: Metrics Foundation and API Contract

## Overview

Priority: P1  
Status: In Progress  
Effort: 10h

Build backend metric model and API contract for commercialization dashboard without breaking current clients.

## Key Insights

- Current analytics payload is telemetry-centric (`totalQueries`, `totalTokensSaved`, `byIntent`).
- Need derived leverage metrics + lineage + confidence fields.
- Must preserve backward compatibility for existing dashboard code during rollout.

## Requirements

Functional:

- Implement server-side aggregation for:
  - CompositeLeverageScore
  - EngineeringHoursSaved
  - TokenEfficiencyGain
  - TasksAccelerated
  - DebugMTTRImprovement
- Add trend series payload for leverage and debug value.
- Add work-type breakdown payload for debug/refactor/exploration/feature.
- Add insight DTOs (observation, interpretation, CTA).

Non-functional:

- API response deterministic and typed.
- Existing `/api/analytics` consumers do not break.
- Guardrails for low-data scenarios (confidence, fallback values).

## Architecture

- Extend analytics domain with dedicated metric computation module.
- Keep route thin (`src/server/routes/analytics.ts`), move logic to service.
- Return `legacy` + `commercial` sections during transition window.

## Related Code Files

Modify:

- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/src/analytics/EventLogger.ts`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/src/server/routes/analytics.ts`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/src/server/routes/query.ts` (only if additional event dimensions needed)

Create:

- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/src/analytics/CommercialMetricsService.ts`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/src/analytics/types.ts`

## Implementation Steps

1. Define TypeScript interfaces for commercial analytics payload.
2. Implement metric calculators with explicit formulas + guardrails.
3. Add work-type classification mapping (from intent/tool/event metadata).
4. Build trend/breakdown aggregation functions.
5. Expose transition API shape (`legacy`, `commercial`, `meta`).
6. Add confidence and data-sufficiency indicators.
7. Add unit tests for calculators and aggregation edge cases.

## Todo List

- [x] Define analytics DTOs and formula constants
- [x] Implement `CommercialMetricsService`
- [x] Integrate service in analytics route
- [x] Add transition response shape
- [x] Add unit tests for metric math

## Success Criteria

- `/api/analytics` returns stable commercial payload fields.
- Metric values reproducible from fixture events.
- Low-data windows return confidence=low with safe fallbacks.

## Risk Assessment

- Risk: missing event attributes for work-type breakdown.  
  Mitigation: add fallback bucket + instrumentation TODO log.

## Security Considerations

- Sanitize query params (`period`, optional filters).
- No sensitive repo paths leaked in commercial payload.

## Next Steps

- Freeze and publish transition API contract details to frontend integration notes.
- Proceed to Phase 2 after frontend types/components consume `legacy + commercial + meta` contract.
