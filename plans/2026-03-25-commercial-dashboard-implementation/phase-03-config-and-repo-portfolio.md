# Phase 3: Config and Repo Portfolio

## Overview

Priority: P2  
Status: Pending  
Effort: 8h

Add non-dashboard surfaces required by design: configuration controls for metric model and repo portfolio view for leverage comparison.

## Key Insights

- Current web app has repo selector but no dedicated repo performance screen.
- No existing config UI for weighting/targets/baselines.
- Need minimum viable controls first; avoid over-engineering persistence model.

## Requirements

Functional:

- Add config screen for:
  - CLS weighting
  - baseline mode selection
  - target thresholds
- Add repo portfolio screen showing leverage ranking and flags.
- Add drilldowns from dashboard insight CTAs.

Non-functional:

- Safe validation for config inputs.
- Persistence strategy clear (file-backed or in-memory + roadmap note).

## Architecture

- Add lightweight route state/navigation in web app.
- Backend provides config get/update endpoint (or static config stub if v1 scope constrained).
- Repo portfolio endpoint returns ranked aggregates by repo.

## Related Code Files

Modify:

- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/web/src/App.tsx`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/web/src/services/api.ts`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/src/server/index.ts`

Create:

- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/web/src/components/RepoPortfolio/RepoPortfolio.tsx`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/web/src/components/AnalyticsConfig/AnalyticsConfig.tsx`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/src/server/routes/analytics-config.ts`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/src/server/routes/repo-portfolio.ts`

## Implementation Steps

1. Define config DTO and validation schema.
2. Implement backend config endpoints (read/update).
3. Implement backend repo-portfolio aggregate endpoint.
4. Build config screen form with validation and save flow.
5. Build repo portfolio table/chart with ranking and risk flags.
6. Wire dashboard CTA links to new surfaces.

## Todo List

- [ ] Define config schema and defaults
- [ ] Implement config API endpoints
- [ ] Implement repo portfolio API endpoint
- [ ] Build config UI and form validation
- [ ] Build repo portfolio UI and drilldowns

## Success Criteria

- User can adjust core metric config and see effect after refresh.
- Repo portfolio screen highlights high/low leverage repos.
- Dashboard CTA navigation works end-to-end.

## Risk Assessment

- Risk: config persistence decisions delayed.  
  Mitigation: ship with clear v1 persistence scope and migration note.

## Security Considerations

- Validate numeric ranges on server side for weights/targets.
- Prevent arbitrary object injection in config payload.

## Next Steps

Proceed to Phase 4 for testing, rollout guards, and documentation updates.
