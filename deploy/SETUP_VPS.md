# MISA platform: first-time setup on a VPS (Ubuntu + pm2 + nginx + MySQL 8)

Use a SEPARATE database and user for this app. Do not reuse another project's MySQL root.
Use letters and digits only in the DB password (special characters break the DATABASE_URL).

## 1. Prerequisites
    node -v        # 18 or 20
    sudo apt install -y nginx mysql-server certbot python3-certbot-nginx git rsync
    sudo npm i -g pm2

## 2. Database
    sudo mysql -e "CREATE DATABASE misadb CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    CREATE USER 'misa'@'localhost' IDENTIFIED BY 'USE_A_LONG_ALPHANUMERIC_PASSWORD';
    GRANT ALL ON misadb.* TO 'misa'@'localhost'; FLUSH PRIVILEGES;"

## 3. Code
    sudo mkdir -p /var/www && sudo chown $USER /var/www && cd /var/www
    git clone <YOUR PRIVATE REPO URL> misa-membership && cd misa-membership
    cp server/.env.example server/.env && nano server/.env     # fill in every value (see below)
    chmod 600 server/.env

server/.env needs: DATABASE_URL (mysql://misa:PASSWORD@127.0.0.1:3306/misadb), PORT=3002,
JWT_SECRET (run `openssl rand -hex 32`), APP_BASE_URL=https://misamembership.online,
ADMIN_SEED_PASSWORD (temporary; each admin changes it at first login), the PRIMEPAY_* values,
and the SMTP_* values for Brevo (SMTP_HOST=smtp-relay.brevo.com, SMTP_PORT=587,
SMTP_USER and SMTP_PASS from Brevo > SMTP & API, SMTP_FROM="MISA Zambia <noreply@misamembership.online>").

## 4. First build and start
    npm install --legacy-peer-deps && npm run build
    cd server && npm install --legacy-peer-deps && npx prisma generate && npx prisma db push
    npx ts-node src/seedAdmins.ts && npx ts-node src/seedCertConfig.ts && npm run build && cd ..
    pm2 start deploy/ecosystem.config.js && pm2 save && pm2 startup    # run the command it prints

## 5. nginx + HTTPS
Edit the CHANGE lines in deploy/nginx.misamembership.online.conf if needed, then follow the
install steps at the top of that file. Point the domain's A record at this server first.

## 6. Backups (do this on day one)
    chmod +x deploy/*.sh
    bash deploy/backup.sh                               # test it once by hand
    ( crontab -l 2>/dev/null; echo "0 2 * * * APP_DIR=/var/www/misa-membership OFFSITE_RSYNC_TARGET= bash /var/www/misa-membership/deploy/backup.sh >> /var/log/misa-backup.log 2>&1" ) | crontab -
A backup that lives only on this server is not enough: this is how the last server's data was lost.
Set OFFSITE_RSYNC_TARGET to another machine (or download the files regularly), and every month
restore one into a scratch database to prove it works.

## 7. Updating later
    bash deploy/deploy.sh

## Restore
    gunzip -c /var/backups/misa/db_YYYYMMDD_HHMMSS.sql.gz | mysql -u misa -p misadb
    tar -xzf /var/backups/misa/uploads_YYYYMMDD_HHMMSS.tar.gz -C /var/www/misa-membership
    pm2 restart misa-server
