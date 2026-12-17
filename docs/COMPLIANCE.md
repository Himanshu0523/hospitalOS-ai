
# Compliance Checklist — India Deployment

## DPDP Act (2023) readiness

- [X] Consent management (per-purpose, revocable)
- [X] Data access controls (RBAC + tenant scope)
- [X] Audit trail (7-year retention default)
- [X] Data deletion workflow (with approval)
- [X] Breach notification path (security events)
- [ ] Data Protection Officer formally appointed
- [ ] Privacy notice published to patients
- [ ] Data Processing Agreement signed with third-party processors
- [ ] Data localisation — all prod data on India-region servers

## ABDM readiness

- [X] Consent-based HIE skeleton
- [X] ABHA link endpoints
- [ ] Sandbox credentials issued
- [ ] Health Information Provider (HIP) registration
- [ ] Health Information User (HIU) registration
- [ ] Consent Manager (CM) integration tested
- [ ] FHIR 4.0.1 conformance verified

## HIPAA-equivalent controls (for international deployments)

- [X] Access control (unique user identification)
- [X] Audit controls (logs of all ePHI access)
- [X] Integrity controls (SHA-256 hashing for documents)
- [X] Person authentication (password + MFA)
- [X] Automatic logoff (15-min access token)
- [X] Encryption in transit (TLS in prod)
- [X] Encryption at rest (AES-256-GCM)
- [X] Emergency access (break-glass)
- [ ] Business Associate Agreements (if deployed outside India)

## Inspection readiness

- [X] Records retention policy configurable
- [X] Immutable audit logs (write-only via service)
- [X] Clinical record versioning (encounter amendments)
- [X] Data export for regulator (CSV audit log export)
- [X] Backup and recovery tested
- [ ] Quarterly access review process formalised
