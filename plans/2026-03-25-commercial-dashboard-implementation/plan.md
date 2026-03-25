---
title: "Commercial Dashboard Implementation Plan"
description: "Implement commercialization-focused dashboard metrics, APIs, and UI flows for CodeAtlas web app"
status: in_progress
priority: P1
effort: 36h
branch: master
tags: [feature, frontend, backend, api]
created: 2026-03-25
---

# Commercial Dashboard Implementation Plan

## Overview

Implement approved commercial dashboard spec (`docs/superpowers/specs/2026-03-25-code-atlas-commercial-dashboard-design.md`) on top of existing web + server architecture.

Goal: shift dashboard from telemetry-only to value-proof cockpit for Tech Leads/Senior Devs, with Composite Leverage Score, executive strip KPIs, trend + work-type breakdown charts, and action-oriented insights.

## Scope

In scope:

- New analytics data model and aggregation service
- New/extended analytics API responses
- Frontend dashboard information architecture refactor
- Config screen for baselines/weights/targets
- Repo-level leverage view and dashboard drilldowns
- Validation, tests, and migration-safe rollout

Out of scope (this plan):

- Billing/entitlement gating
- Multi-tenant org-level enterprise rollups
- Full benchmark engine with external industry cohorts

## Implementation Phases

| #   | Phase                                 | Status      | Effort | Link                                                          |
| --- | ------------------------------------- | ----------- | ------ | ------------------------------------------------------------- |
| 1   | Metrics foundation + API contract     | In Progress | 10h    | [phase-01](./phase-01-metrics-foundation-and-api-contract.md) |
| 2   | Dashboard UX refactor (value cockpit) | Pending     | 12h    | [phase-02](./phase-02-dashboard-ux-value-cockpit.md)          |
| 3   | Config + repo portfolio surfaces      | Pending     | 8h     | [phase-03](./phase-03-config-and-repo-portfolio.md)           |
| 4   | Hardening, testing, rollout           | Pending     | 6h     | [phase-04](./phase-04-hardening-testing-and-rollout.md)       |

## Dependencies

- Existing `EventLogger` analytics pipeline (`src/analytics/EventLogger.ts`)
- Existing analytics route (`src/server/routes/analytics.ts`)
- Existing web dashboard component (`web/src/components/AnalyticsDashboard/AnalyticsDashboard.tsx`)
- Existing API client/types (`web/src/services/api.ts`, `web/src/types/graph.ts`)

## Delivery Criteria

- Dashboard displays executive strip with 5 KPIs
- Trend layer and work-type breakdown charts render from live API data
- Config screen updates weighting/targets safely and persistently
- Repo list shows leverage-oriented ranking and drilldown links
- Existing graph visualization/search behavior remains functional
- Tests cover new aggregation math and API response shape

## Risks

- Derived metrics can become opaque if lineage not explicit
- Incomplete event instrumentation can degrade KPI confidence
- Chart complexity can regress dashboard load/render performance

Mitigation:

- Include metric lineage fields in API
- Add confidence flags/data sufficiency checks
- Keep v1 chart count constrained and memoize transforms

## Unresolved Questions

1. Final formula details for `TaskAcceleration` and `ReliabilityConfidence`.
2. Default target thresholds by maturity stage (new vs advanced users).
3. Whether config settings are global, per-repo, or per-user in v1.

## Progress Notes

- Completed in this execution window:
  - Transition analytics response envelope with explicit `legacy`, `commercial`, `performance`, and `meta` fields.
  - Typed response contract updates in `src/analytics/types.ts`.
  - Deterministic response builder extraction in `src/server/routes/analytics.ts`.
  - Unit coverage for transition response envelope in `tests/unit/analytics/analytics-route-response.test.ts`.
  - Build and full unit test verification green.
- Remaining for Phase 1 closure:
  - Resolve unresolved formula/threshold/config-scope decisions and document final contract assumptions.
