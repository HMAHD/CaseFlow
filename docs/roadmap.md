# Product direction

[Home](../README.md) · [Current behavior](guide.md) · [Technical design](architecture.md)

CaseFlow is designed for a coordinator who maintains customer support records and runs a weekly review. The long-term goal is one update per case, a reliable company workbook and a meeting report that stays accurate after the meeting.

## Available in the 0.6 preview

Desktop SQLite storage, case editing and history, customer profiles, estimated contract balances, change-request estimates, workbook-wide import with field overrides, reviewed Excel copies, local recovery and backup files, correction queues, Friday snapshots and printing.

## Proposed milestones

| Area | Desired outcome | How to accept it |
| --- | --- | --- |
| Import fidelity | Preserve customer-specific fields and detailed status labels. | Reconcile totals and rows by customer against an approved workbook copy. Confirm detailed status mappings against team terminology. |
| Recovery and sync | Save once and track Excel and SharePoint delivery. | Test locked files, offline operation, external edits and rollback before enabling writes. |
| Daily workflow | Reduce repetitive data entry. | Test inline updates, saved filters, configurable ageing rules, keyboard shortcuts and reminders with a regular operator. |
| Friday review | Record each decision, owner and follow-up date. | Carry unresolved actions into the next meeting. Compare new, closed and reopened cases with the previous week. |
| Management reporting | Produce a one-page summary with optional case detail. | Reopen an archived week and reproduce its numbers. Evaluate dedicated PDF, Excel and image exports. |
| Contracts | Separate chargeable, included and free support effort. | Reconcile renewals, carry-forward rules, expiry warnings and approved billing examples. |
| Distribution | Improve trust and upgrade safety. | Test upgrades on physical Windows, Intel Mac and Apple Silicon devices. Plan Windows signing and Apple notarization. |

## Proposed access model

The current preview has no activation checks. The following describes product intent and grants no rights by itself.

- A complimentary, perpetual, offline licence would cover one named operator on one registered device, including their work duties and sharing authorized reports.
- Additional operators and shared workspaces would require separate commercial terms. An optional quotation request would open a message for the user to review and send.
- A private issuance utility would sign entitlements. The desktop app would hold only the verification key. Plan a replacement-device process and recovery access for existing records.
- Keep company data independent from activation. Do not send customer content to a licensing service. A shared edition would require a separate design for user roles, concurrent editing and audit history.

## Decisions before production

Confirm the organization’s approved deployment method, data retention and recovery requirements, whether anyone else edits Excel, which date determines chargeable effort and how a reopened case counts in management reports. Agree on commercial terms and ownership separately before wider deployment.
