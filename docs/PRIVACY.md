
# HospitalOS Privacy Policy (Technical)

## Data collected

| Category          | Examples                                          | Retention                              |
| ----------------- | ------------------------------------------------- | -------------------------------------- |
| Patient identity  | name, DOB, phone, email, address                  | 7 years after last encounter (default) |
| Clinical records  | encounters, diagnoses, prescriptions, lab results | 7 years                                |
| Financial records | invoices, payments, refunds                       | 8 years                                |
| Audit trail       | every sensitive operation                         | 7 years                                |
| Documents         | ID proofs, consents, reports                      | 7 years                                |
| Staff records     | profiles, attendance                              | 3 years post-exit                      |
| Auth sessions     | refresh tokens                                    | 7 days                                 |

## Legal framework (India)

- **DPDP Act, 2023** — Digital Personal Data Protection Act
- **ABDM Data Protection Policy** — for health data exchange
- **Telemedicine Practice Guidelines, 2020** — MCI/NMC
- **Clinical Establishments Act, 2010** — record keeping
- **IT Act, 2000** — electronic records

## Patient rights

- Right to access: `GET /patients/:id` (with consent)
- Right to correction: `PATCH /patients/:id`
- Right to erasure: `POST /compliance/erasure` → approval → anonymization
- Right to consent withdrawal: `POST /consents/:id/revoke`
- Right to breach notification: security events pipeline

## Security controls

| Control               | Implementation                                   |
| --------------------- | ------------------------------------------------ |
| Access control        | RBAC + tenant scope + per-resource policies      |
| Encryption in transit | TLS (enforced in prod)                           |
| Encryption at rest    | AES-256-GCM on PHI fields (Phase 6)              |
| Audit logging         | Every sensitive op (Phase 1+)                    |
| Consent gates         | Consent model + `requireConsent` middleware    |
| Break-glass           | Justified emergency access with review queue     |
| Session management    | Refresh rotation + device list                   |
| Account lockout       | 5 failed attempts → 15 min lockout              |
| Rate limiting         | Login: 10/15min; global: 100/15min               |
| MFA                   | TOTP with recovery codes                         |
| CSRF                  | Double-submit cookie on cookie-auth routes       |
| File uploads          | Allowlist + magic bytes + max 20MB               |
| Document download     | Signed URLs (TTL 15 min)                         |
| Backups               | Nightly + restore test                           |
| Monitoring            | Structured logs + `/metrics` + security events |

## Breach response

1. **Detect** — security event severity ≥ high fires alert
2. **Contain** — revoke sessions, rotate secrets
3. **Assess** — audit logs + access review
4. **Notify** — Data Protection Board within 72 hours if DPDP applies
5. **Remediate** — root cause fix + regression test
6. **Document** — incident report in `docs/incidents/`

## Data Processing Officer

- Name: `<fill>`
- Email: `<fill>`
- Phone: `<fill>`

## Contact for data subject requests

- Email: `<fill>`
- Response SLA: 30 days

## ABDM readiness checklist

- [ ] Registered as HIP (Health Information Provider)
- [ ] Registered as HIU (Health Information User)
- [ ] Consent artefact handling implemented
- [ ] Health information exchange tested on sandbox
- [ ] ABHA number linking live
- [ ] Data localisation confirmed (data must stay in India)
