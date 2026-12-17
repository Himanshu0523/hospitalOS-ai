# HospitalOS Disaster Recovery Plan

## Recovery objectives

| Metric                | Target                                                                  |
| --------------------- | ----------------------------------------------------------------------- |
| RPO (max data loss)   | 24 hours (nightly backup) — reduce to 1 hour by enabling oplog tailing |
| RTO (time to restore) | 2 hours                                                                 |

## Failure scenarios

### Scenario A — Database corruption / accidental delete

1. Stop the backend: `docker compose stop backend`
2. Restore latest backup:
   ```bash
   mongorestore --uri="$MONGODB_URI" --gzip --archive=/backups/hospitalos/mongo/hospitalos-YYYYMMDD-HHMMSS.archive.gz --drop
   ```
3. Restore uploads (if local storage):
   ```bash
   tar -xzf /backups/hospitalos/uploads/uploads-YYYYMMDD-HHMMSS.tar.gz -C backend/
   ```
4. Restart backend: `docker compose start backend`
5. Verify: `curl http://localhost:5000/healthz/ready` → `200`
6. Spot-check: log in, load `/patients`, `/invoices` — confirm data is present.

### Scenario B — Backend host down

1. Deploy the Docker image on a spare host.
2. Restore `.env` / secrets.
3. Restore latest DB backup onto new Mongo.
4. Update DNS / load balancer to point to new host.
5. Verify `/healthz/ready`.

### Scenario C — Redis down

- Background jobs stall but the API keeps serving reads.
- Sessions become invalid if refresh cookies depend on Redis? — No, sessions live in Mongo (`Session` model). Redis only caches OTPs and queues.
- Recovery: `docker compose up -d redis`. BullMQ reconnects automatically.

### Scenario D — MinIO/S3 unavailable

- Existing document metadata is intact (`Document` collection).
- File downloads fail with 403/404 until storage returns.
- No data loss — the objects still exist in S3.
- Recovery: restore MinIO container / verify bucket; signed URLs work again.

## Backup verification schedule

- **Nightly:** `backup.sh` / `backup.ps1` via cron or Windows Scheduled Task.
- **Weekly (Sundays):** `test-backup-restore.ps1` runs a restore cycle against a scratch DB.
- **Monthly:** full DR drill — restore into a fresh host and confirm login + read flows work.

## Contacts & escalation

- Database admin: `<fill>`
- DevOps on-call: `<fill>`
- Security incident: `<fill>`


# HospitalOS Disaster Recovery Plan

## Recovery objectives

| Metric                | Target                                                                  |
| --------------------- | ----------------------------------------------------------------------- |
| RPO (max data loss)   | 24 hours (nightly backup) — reduce to 1 hour by enabling oplog tailing |
| RTO (time to restore) | 2 hours                                                                 |

## Failure scenarios

### Scenario A — Database corruption / accidental delete

1. Stop the backend: `docker compose stop backend`
2. Restore latest backup:
   ```bash
   mongorestore --uri="$MONGODB_URI" --gzip --archive=/backups/hospitalos/mongo/hospitalos-YYYYMMDD-HHMMSS.archive.gz --drop
   ```
