---
name: clinicalguard-compliance
description: Audits Jira tickets and feature specs against clinical safety, HIPAA PHI logging, and offline resilience guardrails via Atlassian MCP before writing or merging code.
---

# ClinicalGuard Compliance Workflow

Use the `ClinicalGuard MCP` tools whenever a user asks you to implement, review, or ship a healthcare feature tied to a Jira issue.

## Required Steps

1. **Gather Policies:** Call `fetch-compliance-policies` to retrieve active clinical and HIPAA guidelines from Confluence.
2. **Audit the Ticket:** Call `run-guardrail-audit` with the Jira `issueKey` (e.g., `MED-101`).
3. **Enforce Guardrails:**
   - If the audit returns `BLOCKED` or `WARNING`, stop code generation and list every violated rule (`CG-CLIN-01`, `CG-PRIV-02`, `CG-REL-03`).
   - Propose the exact code or specification changes needed (such as adding a clinician-in-the-loop disclaimer, PHI encryption/audit logs, or offline fallback handling).
4. **Log Sign-Off:** Once resolved, call `create-audit-record` with the `issueKey`, Confluence `spaceKey`, and summary of verified safeguards.
