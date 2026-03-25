# Phase 4: Hardening, Testing, and Rollout

## Overview

Priority: P1  
Status: Pending  
Effort: 6h

Finalize quality gates, compatibility checks, performance checks, and rollout strategy for safe adoption.

## Key Insights

- Dashboard touches both API shape and UI composition; regression risk is non-trivial.
- Need transition-safe rollout from legacy analytics payload to commercial payload.

## Requirements

Functional:

- Add test coverage for backend metrics and frontend rendering states.
- Add compatibility checks for existing graph/search flows.
- Add migration note for `legacy -> commercial` API transition.

Non-functional:

- Build/test/lint green.
- No major performance regression on dashboard load.

## Architecture

Testing layers:

- Unit tests for metric calculators.
- Route tests for analytics/config/repo-portfolio.
- Component tests for KPI cards/charts/insights.
- Manual smoke for full dashboard + graph interactions.

Rollout:

- Feature-flag or response dual-shape window.
- Remove legacy fields only after frontend migration complete.

## Related Code Files

Modify:

- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/tests/**/*` (existing suites)
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/docs/` relevant summaries

Create:

- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/tests/unit/analytics/commercial-metrics.test.ts`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/tests/integration/server/commercial-analytics-api.test.ts`

## Implementation Steps

1. Add unit tests for CLS and component metrics formulas.
2. Add integration tests for analytics/config/repo-portfolio routes.
3. Add frontend component tests for key dashboard states.
4. Run full build + test suite and resolve regressions.
5. Update docs with new dashboard data contract and rollout notes.
6. Define deprecation timeline for legacy analytics fields.

## Todo List

- [ ] Add unit tests for metric math
- [ ] Add integration tests for new routes
- [ ] Add component-level UI tests
- [ ] Run build/test validation
- [ ] Document rollout and deprecation notes

## Success Criteria

- Test coverage added for all new critical metrics and routes.
- Existing dashboard/graph/search functionality unchanged.
- Release checklist complete with rollback path.

## Risk Assessment

- Risk: hidden coupling to old analytics fields in UI.  
  Mitigation: enforce typed contracts and dual-shape transition period.

## Security Considerations

- Validate all config update endpoints against malformed payloads.
- Ensure no sensitive metadata leaks through insight strings.

## Next Steps

If accepted, begin implementation execution phase-by-phase.
