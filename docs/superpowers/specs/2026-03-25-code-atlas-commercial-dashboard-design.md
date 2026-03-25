# CodeAtlas Commercial Dashboard Design Specification

**Version:** 1.0  
**Date:** 2026-03-25  
**Status:** Approved (Design)

---

## 1. Strategic Intent

### 1.1 Commercial Positioning

CodeAtlas dashboard must evolve from a technical telemetry panel into a commercialization-ready value cockpit.

Core message:

- CodeAtlas does not only visualize code graphs.
- CodeAtlas creates measurable **engineering leverage**.

### 1.2 Priority Order (Confirmed)

1. **A — Prove ROI for enterprise sales**
2. **B — Improve activation/onboarding**
3. **C — Improve retention/expansion**

### 1.3 Primary Persona (Confirmed)

- **Tech Lead / Senior Developer**

### 1.4 Hero Use Case (Confirmed)

- **Debug / incident investigation**

---

## 2. Dashboard Narrative

Dashboard must answer in first 3–5 seconds:

1. How much leverage is CodeAtlas generating now?
2. Which workflows create that leverage?
3. What should user do next?

Narrative hierarchy:

- Top: executive-level value proof
- Middle: trend + breakdown evidence
- Bottom: actionable insights and drill-down paths

---

## 3. KPI Framework

## 3.1 North-Star KPI

### Composite Leverage Score (CLS)

Single headline metric for rapid value perception.

Proposed v1 formula (0–100 scale):

- `CLS = 0.4 * Time Leverage + 0.3 * Token Leverage + 0.2 * Task Acceleration + 0.1 * Reliability Confidence`

Design rules:

- CLS is never shown alone.
- CLS must always be accompanied by component drivers.
- CLS must always show period-over-period delta.

## 3.2 Baseline Strategy (Confirmed)

Hybrid baseline:

- **A:** Self historical baseline (team/user past performance)
- **C:** Product target baseline (defined efficiency targets)

Why:

- Self baseline creates trust and personalization.
- Product target creates commercial comparability and sales narrative.

---

## 4. Executive Strip (Top Row)

Top row contains exactly 5 value-proof KPIs:

1. **Composite Leverage Score**
2. **Engineering Hours Saved (7d/30d)**
3. **Token Efficiency Gain (%)**
4. **Tasks Accelerated (%)**
5. **Debug MTTR Improvement (%)**

Each KPI card includes:

- Current value
- Delta vs previous period
- Status vs target (ahead/on-track/behind)

---

## 5. Chart Strategy

## 5.1 Layer 1 — Trend Over Time

1. **Leverage Trend** (line chart)
   - Series: CLS, hours saved, token efficiency
2. **Debug Value Trend** (line/area chart)
   - Series: MTTR improvement, debug workflow leverage indicators

Goal:

- Show whether value is compounding or regressing.

## 5.2 Layer 2 — Breakdown by Work Type (Confirmed)

Work types:

- Debug
- Refactor
- Exploration
- Feature Development

Charts:

1. **Leverage Contribution by Work Type** (stacked bar)
2. **Actual vs Baseline vs Target by Work Type** (grouped bar)

Goal:

- Show where leverage comes from.
- Show which workflow underperforms target.

## 5.3 Insight + CTA Layer

A prioritized insight list (3–5 items), each with CTA.

Example insight structure:

- Observation: "Debug contributes 52% of total leverage this week."
- Interpretation: "Token efficiency in refactor is below target by 18%."
- Action: "Open repo performance" / "Tune baseline config" / "Inspect query patterns"

---

## 6. Multi-Screen Information Architecture

### 6.1 Dashboard (Value Cockpit)

Role:

- Prove value
- Detect trend shifts
- Route user to next action

### 6.2 Repo List (Portfolio View)

Role:

- Compare repo-level leverage
- Identify high-usage low-value repos
- Prioritize intervention and case-study candidates

### 6.3 Config (Measurement Control)

Role:

- Control metric definitions and trustworthiness
- Configure:
  - CLS weighting
  - baseline selection
  - target thresholds
  - work-type classification rules

### 6.4 Graph/Analysis Screens (Execution Layer)

Role:

- Take investigative action after dashboard signals
- Perform query/context/impact workflows to resolve issues

---

## 7. Data Model Layers

### Layer 1 — Raw Usage Signals

- Query count
- Token usage and token savings
- Session count
- Tools used (`query`, `context`, `impact`, `auto_context`)
- Work type classification

### Layer 2 — Workflow Outcome Signals

- Time-to-useful-context
- Estimated resolution acceleration
- Debug MTTR deltas
- Repeated-query reduction
- Confidence indicators

### Layer 3 — Aggregated Leverage Metrics

- Hours saved
- Token efficiency gain
- Tasks accelerated
- Debug improvement
- Contribution by workflow

### Layer 4 — Commercial Metrics

- Composite Leverage Score
- Target attainment
- Baseline comparison
- Expansion-ready performance narratives

---

## 8. Rollout Plan

### Phase 1 — Value Proof MVP

Deliver:

- Executive strip (5 KPIs)
- Trend charts
- Work-type breakdown
- Insight + CTA panel

### Phase 2 — Repo Portfolio Layer

Deliver:

- Repo ranking by leverage
- Underperforming repo detection
- Drill-down integration from dashboard

### Phase 3 — Configurable Commercial Layer

Deliver:

- Configurable weighting
- Configurable targets
- Baseline presets and governance controls

### Phase 4 — Enterprise Roll-up

Deliver:

- Team/org rollups
- Buyer-facing ROI summaries
- Governance and adoption signals for enterprise stakeholders

---

## 9. Design Constraints and Guardrails

1. Avoid vanity metrics without actionability.
2. Every headline KPI must map to a drill-down path.
3. Do not overload v1 with excessive charts.
4. Prioritize clarity and trust over visual novelty.
5. Preserve transparent metric lineage (raw -> derived -> composite).

---

## 10. Open Items (To finalize in implementation planning)

1. Exact operational formulas for:
   - Task Acceleration
   - Reliability Confidence
2. Default target thresholds per KPI by maturity stage.
3. Data sufficiency thresholds before showing CLS as "high confidence".
4. Alerting rules for negative trend inflection.

---

## 11. Final Decision Record

Confirmed decisions:

- Strategy: **D**, with priority **A > B > C**
- Persona: **C (Tech Lead / Senior Dev)**
- Value emphasis: not only time; include token and broader leverage
- Dashboard type: **Hybrid, first layer A (personal productivity)**
- Headline: **Composite Leverage Score**
- Top layout: **Executive strip**
- Main chart flow: **Trend first, then breakdown by work type**
- Hero workflow: **Debug / incident investigation**
- Baseline approach: **Hybrid A + C**
