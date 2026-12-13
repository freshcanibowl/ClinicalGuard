import Resolver from '@forge/resolver';
import api, { route, storage } from '@forge/api';

const resolver = new Resolver();

const MANAGED_LABELS = ['clinicalguard-blocked', 'clinicalguard-warning', 'clinicalguard-passed'];

// --- 1. DETERMINISTIC GUARDRAIL ENGINE ---
function evaluateClinicalGuardrails(summary, descriptionText) {
  const fullText = `${summary} ${descriptionText}`.toLowerCase();
  const findings = [];

  // Rule CG-CLIN-01: Clinical / Medical Alert Guardrail
  const clinicalTriggers = ['potassium', 'dosage', 'medication', 'diagnosis', 'alert', 'vital', 'renal', 'ckd'];
  const hasClinicalTrigger = clinicalTriggers.some((word) => fullText.includes(word));
  const hasDisclaimerRef =
    fullText.includes('disclaimer') ||
    fullText.includes('clinician') ||
    fullText.includes('review');

  if (hasClinicalTrigger && !hasDisclaimerRef) {
    findings.push({
      ruleId: 'CG-CLIN-01',
      severity: 'HIGH',
      message:
        'Clinical feature detected without mandatory medical disclaimer or clinician-in-the-loop verification.'
    });
  }

  // Rule CG-PRIV-02: PHI / PII Encryption & Logging Guardrail
  const phiTriggers = ['patient', 'phi', 'ehr', 'fhir', 'lab result', 'medical record', 'biomarker'];
  const hasPhiTrigger = phiTriggers.some((word) => fullText.includes(word));
  const hasSecurityRef =
    fullText.includes('encrypt') ||
    fullText.includes('audit log') ||
    fullText.includes('hipaa');

  if (hasPhiTrigger && !hasSecurityRef) {
    findings.push({
      ruleId: 'CG-PRIV-02',
      severity: 'HIGH',
      message:
        'Patient Health Information (PHI) scope detected without explicit encryption or audit-logging requirements.'
    });
  }

  // Rule CG-REL-03: Offline / Fallback Resilience Check
  if (fullText.includes('sync') || fullText.includes('push notification')) {
    if (!fullText.includes('offline') && !fullText.includes('fallback')) {
      findings.push({
        ruleId: 'CG-REL-03',
        severity: 'MEDIUM',
        message: 'Real-time alert/sync feature lacks offline fallback specification.'
      });
    }
  }

  const status = findings.some((f) => f.severity === 'HIGH')
    ? 'BLOCKED'
    : findings.length > 0
      ? 'WARNING'
      : 'PASSED';

  return { status, checkedAt: new Date().toISOString(), findings };
}

// Helper to flatten Jira Atlassian Document Format (ADF) into plain text
function extractTextFromADF(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.text) return node.text;
  if (Array.isArray(node.content)) {
    return node.content.map(extractTextFromADF).join(' ');
  }
  return '';
}

// --- 2. HELPER: AUTOMATED JIRA COMPLIANCE LABEL SYNC ---
async function syncComplianceLabels(issueKey, currentLabels = [], auditStatus) {
  const targetLabel =
    auditStatus === 'BLOCKED'
      ? 'clinicalguard-blocked'
      : auditStatus === 'WARNING'
        ? 'clinicalguard-warning'
        : 'clinicalguard-passed';

  const hasTarget = currentLabels.includes(targetLabel);
  const staleLabels = MANAGED_LABELS.filter(
    (label) => label !== targetLabel && currentLabels.includes(label)
  );

  // Idempotent: skip the API call (and the update event it would fire) when
  // the labels are already correct.
  if (hasTarget && staleLabels.length === 0) {
    return;
  }

  const updateOps = [];
  if (!hasTarget) {
    updateOps.push({ add: targetLabel });
  }
  for (const stale of staleLabels) {
    updateOps.push({ remove: stale });
  }

  await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ update: { labels: updateOps } })
  });
}

// --- 3. ROVO ACTION 1: FETCH CONFLUENCE COMPLIANCE POLICIES ---
export async function getPolicies(payload) {
  const keyword = payload?.keyword || 'compliance';
  const cql = `type = "page" AND (title ~ "${keyword}" OR text ~ "guardrail" OR text ~ "HIPAA")`;
  const params = new URLSearchParams({ cql, limit: '5', expand: 'body.storage' });

  const response = await api.asApp().requestConfluence(
    route`/wiki/rest/api/content/search?${params.toString()}`
  );

  if (!response.ok) {
    return { error: `Failed to search Confluence: ${response.status}` };
  }

  const data = await response.json();
  const policies = (data.results || []).map((page) => ({
    id: page.id,
    title: page.title,
    url: `${data._links?.base || ''}${page._links?.webui || ''}`,
    excerpt: (page.body?.storage?.value || '').replace(/<[^>]*>?/gm, '').slice(0, 400)
  }));

  return { count: policies.length, policies };
}

// --- 4. ROVO ACTION 2: RUN GUARDRAIL AUDIT & SYNC LABELS ---
export async function auditTicket(payload) {
  const { issueKey } = payload;
  const response = await api.asApp().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,description,status,labels`
  );

  if (!response.ok) {
    return { error: `Could not fetch Jira issue ${issueKey}: ${response.status}` };
  }

  const issue = await response.json();
  const summary = issue.fields?.summary || '';
  const currentLabels = issue.fields?.labels || [];
  const descriptionText = extractTextFromADF(issue.fields?.description);

  const auditResult = evaluateClinicalGuardrails(summary, descriptionText);
  const record = { issueKey, summary, ...auditResult };

  await syncComplianceLabels(issueKey, currentLabels, auditResult.status);
  await storage.set(`audit:${issueKey}`, record);

  return record;
}

// --- 5. ROVO ACTION 3: CREATE CONFLUENCE AUDIT RECORD ---
export async function createConfluenceAudit(payload) {
  const { issueKey, spaceKey, auditSummary } = payload;

  // Escape user-supplied summary so it can't inject Confluence storage markup
  const safeSummary = String(auditSummary)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const bodyHtml = `
    <h2>ClinicalGuard Automated Compliance Record</h2>
    <p><strong>Jira Issue:</strong> ${issueKey}</p>
    <p><strong>Timestamp:</strong> ${new Date().toISOString()}</p>
    <h3>Audit Summary &amp; Guardrail Evaluation</h3>
    <p>${safeSummary}</p>
  `;

  const response = await api.asApp().requestConfluence(route`/wiki/rest/api/content`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'page',
      title: `Compliance Audit - ${issueKey} (${new Date().toISOString().slice(0, 10)})`,
      space: { key: spaceKey },
      body: { storage: { value: bodyHtml, representation: 'storage' } }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    return { error: `Confluence page creation failed: ${errText}` };
  }

  const created = await response.json();
  return {
    message: 'Compliance audit page created in Confluence.',
    pageId: created.id,
    title: created.title
  };
}

// --- 6. JIRA EVENT TRIGGER: AUTO-AUDIT ON ISSUE CREATE OR UPDATE ---
export async function onIssueChange(event) {
  const issueKey = event?.issue?.key;
  if (!issueKey) {
    return;
  }

  // Skip app-triggered updates to prevent infinite trigger loops
  if (event?.associatedUsers?.length === 0) {
    return;
  }

  const changedFields = (event?.changelog?.items || []).map((item) => item.field);
  const isCreation = event?.eventType === 'avi:jira:created:issue';
  const relevantChange = changedFields.some((field) =>
    ['summary', 'description', 'labels'].includes(field)
  );

  // Ignore label-only updates that the app itself performed — syncing labels
  // fires an update event, and re-auditing unchanged text would loop.
  const onlyManagedLabelChange =
    changedFields.length > 0 &&
    changedFields.every((field) => field === 'labels');

  if ((!isCreation && !relevantChange) || onlyManagedLabelChange) {
    return;
  }

  await auditTicket({ issueKey });
}

// --- 7. UI KIT PANEL RESOLVERS ---
resolver.define('getStoredAudit', async ({ context }) => {
  const issueKey = context.extension.issue.key;
  return (await storage.get(`audit:${issueKey}`)) || null;
});

resolver.define('triggerManualAudit', async ({ context }) => {
  const issueKey = context.extension.issue.key;
  return await auditTicket({ issueKey });
});

export const handler = resolver.getDefinitions();
