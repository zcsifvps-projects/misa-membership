# Deployment: first-time setup on a VPS (Ubuntu + pm2 + nginx + MySQL 8)

Use a SEPARATE database and database user for this app. Do not reuse another project's MySQL root.
Use letters and digits only in the database password (special characters break `DATABASE_URL`).

## 1. Prerequisites
    node -v        # 18 or 20
    sudo apt install -y nginx mysql-server certbot python3-certbot-nginx git rsync
    sudo npm i -g pm2

## 2. Database
    sudo mysql -e "CREATE DATABASE misadb CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    CREATE USER 'misa'@'localhost' IDENTIFIED BY 'USE_A_LONG_ALPHANUMERIC_PASSWORD';
    GRANT ALL ON misadb.* TO 'misa'@'localhost'; FLUSH PRIVILEGES;"

## 3. Code and environment
    sudo mkdir -p /var/www && sudo chown $USER /var/www && cd /var/www
    git clone <YOUR PRIVATE REPO URL> misa-membership && cd misa-membership
    cp backend/.env.example backend/.env && nano backend/.env     # every variable is explained inside
    chmod 600 backend/.env

Minimum for production: `DATABASE_URL`, `PORT=3002`, a NEW `JWT_SECRET` (`openssl rand -hex 32`),
`APP_BASE_URL=https://misamembership.online`, `NODE_ENV=production`, `CORS_ORIGINS`, `ADMIN_SEED_PASSWORD`,
the four `SMTP_*` values plus `SMTP_FROM` (Brevo). The three `PRIMEPAY_*` values are needed only if you switch members to online payment; by default members pay MISA directly (see `docs/PAYMENTS.md`).
Never reuse a secret that was ever shown in a chat, a screenshot or a committed file.

With `NODE_ENV=production` the API refuses to start (and pm2 shows the reason in `pm2 logs misa-server`) if
`DATABASE_URL` or `APP_BASE_URL` is missing, if `APP_BASE_URL` is not a public `https://` address, or if `JWT_SECRET`
is shorter than 32 characters. Card payments additionally need `PRIMEPAY_CARD_BASE_URL`; there is no built-in card address.
There is no demo seed any more: a fresh database gets only the real tiers (created on first start), the two admins
(`npm run seed:admins`) and the certificate signatories (`npm run seed:cert`).
A finance account can be created with an invite from System > Finance accounts (needs e-mail), or directly from the
command line with a password you type: `cd backend && npm run seed:finance -- <email> <first name> <last name>`
(run it again with just the e-mail to reset that finance password).

## 4. First build and start
    cd frontend && npm install --legacy-peer-deps && npm run build && cd ..
    cd backend && npm install --legacy-peer-deps && npx prisma generate && npx prisma db push   # also run after any update that adds columns
    npm run seed:admins && npm run seed:cert && npm run build && cd ..
    pm2 start deploy/ecosystem.config.js && pm2 save && pm2 startup    # run the command it prints
    curl http://127.0.0.1:3002/api/health                              # {"status":"ok"}

## 5. nginx + HTTPS
Point the domain's A record at this server first. The site is served from `frontend/dist` and `/api` is
proxied to port 3002. Follow the install steps at the top of `deploy/nginx.misamembership.online.conf`
(copy, enable, `nginx -t`, reload, then certbot).

## 6. Backups (do this on day one)
The passphrase lives in `~/misa-secrets/backup.env` (`BACKUP_PASSPHRASE=…`, chmod 600; a copy in the password manager).

    ( set -a; . ~/misa-secrets/backup.env; set +a; bash deploy/backup.sh )   # test it once by hand
    (crontab -l 2>/dev/null | grep -v 'misa-membership/deploy/backup.sh'; echo '30 1 * * * set -a; . $HOME/misa-secrets/backup.env; set +a; bash /var/www/misa-membership/deploy/backup.sh >> /var/backups/misa/backup.log 2>&1') | crontab -

Disk use: the database is dumped every night and kept 14 days (a few MB each). The uploaded documents are
archived once a week (Sundays) and only the newest 2 archives are kept (`UPLOADS_EVERY`, `UPLOADS_KEEP`); the
archive is skipped with a WARNING in the log when the disk is too full. Check with `du -sh /var/backups/misa`.

A backup that lives only on this server is not enough: this is how the previous server's data was lost.
Set `OFFSITE_RSYNC_TARGET` to another machine (or download the files regularly), and every month restore one
into a scratch database to prove it works.

## 7. Before real members use it
- Change both admin passwords: `cd backend && npm run set-admin-password -- <admin email>`.
- Sign in as admin, open Settings and fill in **How members pay** (the bank and mobile-money details members should pay into). Create a finance account (System, Finance accounts) and do one full test: report a payment as a member, confirm it as finance.
- Only if you will use online payment: set `PRIMEPAY_API_KEY` and the callback username/password, then run one real test payment before choosing Online or Both.
- Send yourself a password-reset email to confirm Brevo delivers.
- Run `cd backend && npm run test:security` against the LOCAL server (never production) and keep the output.
- Each admin turns on two-factor sign-in (Dashboard, Settings) and stores the recovery codes safely.
- Set `BACKUP_ENCRYPTION_KEY` in `backend/.env` and `BACKUP_PASSPHRASE` for the cron job, store both passphrases in a password manager (not on the server), then prove a restore works (see below).
- Optional: `ADMIN_ALLOWED_IPS` if admins have fixed IP addresses.

## 8. Updating later
    bash deploy/deploy.sh

## Restore
Encrypted app backup (`.sql.gz.enc`):

    cd backend && BACKUP_ENCRYPTION_KEY='passphrase' npm run decrypt-backup -- /path/misamdb_X.sql.gz.enc > restored.sql && mysql -u misa -p misadb < restored.sql

Encrypted nightly backup (`.enc`):

    BACKUP_PASSPHRASE='passphrase' openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in db_X.sql.gz.enc | gunzip | mysql -u misa -p misadb

Unencrypted:

    gunzip -c /var/backups/misa/db_YYYYMMDD_HHMMSS.sql.gz | mysql -u misa -p misadb
    tar -xzf /var/backups/misa/uploads_YYYYMMDD_HHMMSS.tar.gz -C /var/www/misa-membership
    pm2 restart misa-server
