# Privacy Policy — ClinicalGuard Rovo

**Effective Date:** December 2026

## 1. Data Architecture & Hosting

ClinicalGuard Rovo is built 100% natively on the **Atlassian Forge** platform (`nodejs20.x`). All application logic runs inside Atlassian's isolated cloud infrastructure.

## 2. Data Accessed & Processed

To perform compliance and clinical safety audits, the app accesses:

- **Jira Issue Data:** Issue keys, summaries, descriptions, and labels (via `read:jira-work` and `write:jira-work` scopes).
- **Confluence Content:** Policy pages and generated compliance audit pages (via `read:confluence-content.all`, `write:confluence-content`, and `search:confluence` scopes).

## 3. Data Storage & Retention

- Audit statuses and rule violation summaries are stored strictly within **Atlassian Forge App Storage** (`storage:app`), isolated per customer tenant.
- **Zero External Transmission:** ClinicalGuard Rovo does not transmit, sell, or store customer Jira or Confluence data on any external servers or third-party databases.
- When the app is uninstalled from a site, Atlassian automatically deletes all associated Forge Storage data.

## 4. Contact & Support

For privacy inquiries, data deletion questions, or technical support, please open an issue on our GitHub repository or contact the developer via the support email listed on our Atlassian Marketplace profile.
