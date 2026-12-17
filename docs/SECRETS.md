# Secrets policy

## Do not commit
- `.env` (already in .gitignore)
- Any file containing `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `S3_SECRET_KEY`, `SENDGRID_API_KEY`, `TWILIO_AUTH_TOKEN`, `SENTRY_DSN`

## Rotation
| Secret | Cadence | How |
|--------|---------|-----|
| JWT_ACCESS_SECRET | 90 days | Rotate; users re-login once |
| JWT_REFRESH_SECRET | 90 days | Rotate; all refresh tokens invalid - users must re-login |
| COOKIE_SECRET | 90 days | Rotate |
| S3_SECRET_KEY | 180 days | Rotate in MinIO/S3 console, update env |
| SMTP_PASS | 180 days | Rotate in SMTP provider |
| DB password | 180 days | Rotate in Mongo; update connection string |

## Production checklist
- [ ] `.env` never committed
- [ ] Secrets loaded from OS-level env or secret manager (not from a file inside the container image)
- [ ] Access to secret manager restricted to operators
- [ ] Audit logs enabled for secret manager access
- [ ] Rotation schedule documented and tracked
