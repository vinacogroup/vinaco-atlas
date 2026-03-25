# Phase 2: Dashboard UX Value Cockpit

## Overview

Priority: P1  
Status: Pending  
Effort: 12h

Refactor web dashboard to present value-proof hierarchy: executive strip, trends, work-type breakdown, and insight CTAs.

## Key Insights

- Current `AnalyticsDashboard.tsx` is a single panel with limited telemetry charts.
- New structure needs clearer hierarchy and composition into smaller components.
- Existing `App.tsx` layout already has a right sidebar; decide whether to keep sidebar or shift to full-width dashboard section.

## Requirements

Functional:

- Render executive strip (5 KPI cards).
- Render trend charts (leverage + debug trend).
- Render work-type breakdown charts.
- Render insight panel with actionable CTA links.
- Show metric confidence and baseline context labels.

Non-functional:

- Keep chart rendering performant.
- Maintain responsive behavior.
- Preserve accessibility labels/semantics.

## Architecture

Split monolithic dashboard component into focused pieces:

- `ExecutiveStrip`
- `LeverageTrendCharts`
- `WorkTypeBreakdown`
- `InsightsPanel`

Use one shared hook for data fetching + transform memoization.

## Related Code Files

Modify:

- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/web/src/components/AnalyticsDashboard/AnalyticsDashboard.tsx`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/web/src/App.tsx`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/web/src/services/api.ts`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/web/src/types/graph.ts`

Create:

- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/web/src/components/AnalyticsDashboard/ExecutiveStrip.tsx`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/web/src/components/AnalyticsDashboard/LeverageTrendCharts.tsx`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/web/src/components/AnalyticsDashboard/WorkTypeBreakdown.tsx`
- `/Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas/web/src/components/AnalyticsDashboard/InsightsPanel.tsx`

## Implementation Steps

1. Add frontend types for commercial analytics payload.
2. Extend API client to consume transition payload safely.
3. Build executive strip components with loading/error states.
4. Build trend chart section using existing Recharts stack.
5. Build work-type breakdown chart section.
6. Build insight panel + CTA handlers (linking to repo/config surfaces).
7. Integrate into app layout without regressing graph interactions.

## Todo List

- [ ] Add new analytics types in frontend
- [ ] Refactor analytics dashboard into subcomponents
- [ ] Implement executive strip
- [ ] Implement trend and breakdown charts
- [ ] Implement insights and CTA routes
- [ ] Validate responsiveness and loading states

## Success Criteria

- Dashboard visually matches approved information hierarchy.
- All KPI and chart widgets render from API payload.
- Loading/error/empty states are explicit and user-friendly.

## Risk Assessment

- Risk: chart overload impacts readability/performance.  
  Mitigation: enforce v1 chart scope and memoized transforms.

## Security Considerations

- Escape/sanitize any dynamic labels rendered from backend insights.

## Next Steps

Proceed to Phase 3 for config + repo portfolio integrations.
