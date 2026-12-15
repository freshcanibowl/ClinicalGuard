# ClinicalGuard Rovo

**Deterministic clinical & HIPAA compliance guardrails for Jira, Confluence, Rovo & Model Context Protocol (MCP).**

Built 100% natively on **Atlassian Forge (`nodejs20.x`)** for **Codegeist 2026** (*Apps for Specialized Industries* + *Rovo Agent*, *Atlassian MCP*, *Teamwork Graph*, and *Marketplace* bonus tracks).

---

## Overview

In regulated healthcare and med-tech software development, teams move fast in Jira while critical HIPAA privacy rules, clinical alert disclaimers, and offline-resilience standards remain locked inside static Confluence pages.

**ClinicalGuard Rovo** bridges that gap by turning organizational Confluence policies into active, deterministic release guardrails across the entire engineering lifecycle:

1. **Real-Time Jira Event Auditing (`trigger` + `jira:issuePanel`):** Automatically scans every created or updated Jira issue against deterministic clinical safety (`CG-CLIN-01`), PHI encryption/audit logging (`CG-PRIV-02`), and offline fallback (`CG-REL-03`) rules.
2. **Automated Workflow Release Gating:** Syncs `clinicalguard-blocked`, `clinicalguard-warning`, or `clinicalguard-passed` labels on Jira issues so native Jira workflow conditions physically block risky issues from transitioning to *Done*.
3. **Assignable Rovo Compliance Agent (`rovo:agent`):** Summon **ClinicalGuard Reviewer** in Rovo Chat to search internal Confluence policies, explain flagged risks, and generate structured compliance audit subpages in Confluence.
4. **Atlassian MCP Server (`rovo:mcp` + `SKILL.md`):** Exposes all compliance tools via Model Context Protocol (`ClinicalGuard MCP`) alongside an open-source `SKILL.md` skill so IDE agents (Claude Code, Cursor, VS Code) audit tickets *before* writing code.

---

## System Architecture

```text
+-----------------------------------------------------------------------------------+
|                        ATLASSIAN CLOUD (ZERO EXTERNAL EGRESS)                     |
|                                                                                   |
|  +-----------------------+     avi:jira:created/updated     +------------------+  |
|  |      Jira Cloud       | -------------------------------> |  Forge Event     |  |
|  |  - Issue Description  |                                  |  Trigger         |  |
|  |  - Workflow Labels    | <------------------------------- |  (onIssueChange) |  |
|  |  - UI Kit Issue Panel |      Syncs Compliance Labels     +--------+---------+  |
|  +-----------+-----------+                                           |            |
|              ^                                                       v            |
|              | Reads Stored Audit                          +---------+---------+  |
|              |                                             |   Deterministic   |  |
|  +-----------+-----------+                                 | Guardrail Engine  |  |
|  |  Forge App Storage    | <------------------------------ |  - CG-CLIN-01     |  |
|  |    (storage:app)      |      Saves Audit Result         |  - CG-PRIV-02     |  |
|  +-----------------------+                                 |  - CG-REL-03      |  |
|                                                            +---------+---------+  |
|  +-----------------------+     CQL Policy Search & Audit             |            |
|  |   Confluence Cloud    | <-----------------------------------------+            |
|  |  - Policy Pages       | ------------------------------------------+            |
|  |  - Audit Sign-off Log |      Creates Timestamped Audit Record                  |
|  +-----------------------+                                           ^            |
|                                                                      |            |
|  +-----------------------+     Invokes 3 Rovo Actions      +---------+---------+  |
|  |  Rovo Chat & Studio   | ------------------------------> |   Forge Actions   |  |
|  | (ClinicalGuard Agent) |                                 |  & Rovo MCP Server|  |
|  +-----------------------+                                 +---------+---------+  |
+----------------------------------------------------------------------|------------+
                                                                       |
                                                              MCP Protocol + SKILL.md
                                                                       v
                                                             +-------------------+
                                                             | External AI IDEs  |
                                                             | (Claude / Cursor) |
                                                             +-------------------+
```

---

## Deterministic Guardrail Rules

| Rule ID | Category | Severity | Trigger Condition & Required Safeguard |
|---|---|---|---|
| `CG-CLIN-01` | Clinical Safety | HIGH (BLOCKED) | Detects clinical/medical terms (potassium, dosage, medication, diagnosis, vital, renal, ckd) without a disclaimer, clinician, or review safeguard. |
| `CG-PRIV-02` | HIPAA / PHI Privacy | HIGH (BLOCKED) | Detects patient data terms (patient, phi, ehr, fhir, lab result, biomarker) without explicit encrypt, audit log, or hipaa controls. |
| `CG-REL-03` | Offline Resilience | MEDIUM (WARNING) | Detects real-time sync or push notification features lacking an offline or fallback specification. |

---

## Repository Structure

```text
ClinicalGuard/
├── manifest.yml           # Forge modules: rovo:agent, rovo:mcp, action, trigger, jira:issuePanel
├── src/
│   ├── index.js           # Guardrail engine, Rovo actions, trigger handler, UI resolvers
│   └── frontend/
│       └── index.jsx      # Forge UI Kit Jira issue panel (Red/Amber/Green badge)
├── test/
│   └── engine.test.mjs    # Functional tests for the deterministic guardrail engine
├── SKILL.md               # Open-source agent skill for external MCP clients
├── PRIVACY.md             # Privacy policy (required for Marketplace listing)
├── README.md              # This file
└── package.json
```

---

## Quick Start & Installation

### Prerequisites

- Node.js 20.x or later
- Atlassian Forge CLI (`npm install -g @forge/cli`)
- An Atlassian Cloud development site with Jira, Confluence, and Rovo enabled

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/freshcanibowl/ClinicalGuard.git
cd ClinicalGuard
npm install
```

### 2. Register, Deploy & Install

```bash
forge login
forge register
forge deploy -e production
forge install -e production
```

Follow the interactive prompts to install the app onto both Jira and Confluence on your site.

---

## Using SKILL.md with External MCP Clients

This repository includes an open-source SKILL.md file designed to pair with the ClinicalGuard MCP server (`rovo:mcp` module).

**How MCP exposure works:** The app's three tools (`fetch-compliance-policies`, `run-guardrail-audit`, `create-audit-record`) are exposed through your site's **Atlassian MCP server** — the organization-level gateway (managed in Atlassian Administration → Connectors → Atlassian MCP server) that lets external AI tools like Claude.ai and ChatGPT connect to Atlassian apps. Because the app declares `rovo:mcp` and is installed on the site, its tools are discoverable through this server; no per-app configuration is needed.

1. Verify the Atlassian MCP server is available for your site in Atlassian Administration → Connectors → Atlassian MCP server (it is enabled by default for Codegeist dev sites).
2. Connect your IDE agent (Claude Code, Cursor, or VS Code) to your site's Atlassian Remote MCP endpoint (URL format: `https://mcp.atlassian.com/v1/site/{cloudId}` — the cloudId is visible in the MCP server admin page URL).
3. Copy `SKILL.md` into your project's agent skills directory (e.g., `.claude/skills/clinicalguard-compliance/SKILL.md` or `.cursor/skills/`).
4. Ask your AI coding assistant to implement a Jira ticket (e.g., "Implement DESIGN-8"). The agent will automatically invoke `fetch-compliance-policies` and `run-guardrail-audit` before generating code.

---

## Judge Testing Guide (Step-by-Step)

To verify all features end-to-end in under 3 minutes:

**Note on the issue panel:** In the new Jira issue view, the ClinicalGuard Compliance Status panel appears under **View app actions** on the issue page (the "..." app actions button next to the work item summary). It is rendered as "ClinicalGuard Compliance Status" with a `DEV` tag in the development environment.

### Test 1: Seed Confluence Policy Context

1. Open Confluence and create a space with key `MED`.
2. Create a page titled **HIPAA & Clinical Alert Guardrail Policy** containing:

   > All patient biomarker alerts (including potassium and renal alerts) must include a clinician-in-the-loop disclaimer, HIPAA-compliant encryption, audit logging, and an offline fallback mode.

### Test 2: Automated Jira Trigger & Compliance Panel (BLOCKED State)

1. In Jira, create a new issue in your project:
   - **Summary:** `Add high-potassium push notification for CKD patients`
   - **Description:** `Send immediate mobile alert when lab results show elevated potassium.`
2. Open the newly created issue (refresh once if needed).
3. Observe:
   - The **ClinicalGuard Compliance Status** panel displays `BLOCKED` with red cards for `CG-CLIN-01` and `CG-PRIV-02` (plus amber `CG-REL-03`).
   - The label `clinicalguard-blocked` is automatically applied to the issue.

### Test 3: Rovo Agent Audit & Confluence Record Generation

1. Open Rovo Chat and select **ClinicalGuard Reviewer**.
2. Send the prompt:

   > Audit <ISSUE-KEY> against our Confluence compliance policies and create an audit record in space MED.

3. Rovo will invoke `fetch-compliance-policies`, `run-guardrail-audit`, and `create-audit-record`, generating a new timestamped compliance sign-off page inside the `MED` Confluence space.

### Test 4: Remediate & Verify (PASSED State)

1. Edit the Jira issue description to add:

   > Includes mandatory clinician disclaimer, HIPAA encrypted audit logging, and offline fallback storage.

2. Save the issue. The Forge trigger automatically re-evaluates the ticket, updates the UI Panel to `PASSED`, and swaps the label to `clinicalguard-passed`.

---

## Privacy & Security

ClinicalGuard Rovo runs 100% inside Atlassian's isolated Forge runtime with zero external server calls. See [PRIVACY.md](PRIVACY.md) for full details.
