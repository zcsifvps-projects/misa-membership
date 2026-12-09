// Decrypts a backup made by the app when BACKUP_ENCRYPTION_KEY is set.
//   BACKUP_ENCRYPTION_KEY='your passphrase' npm run decrypt-backup -- path/to/misamdb_X.sql.gz.enc > restored.sql
// Then load it with:  mysql -u misa -p misadb < restored.sql
import fs from 'fs';
import zlib from 'zlib';
import { pipeline } from 'stream/promises';
import { createBackupDecryptor, HEADER_LEN, TAG_LEN } from './backupCrypto';

async function main() {
  const file = process.argv[2];
  const passphrase = process.env.BACKUP_ENCRYPTION_KEY;
  if (!file || !passphrase) {
    console.error("Usage: BACKUP_ENCRYPTION_KEY='passphrase' npm run decrypt-backup -- <file.sql.gz.enc> > restored.sql");
    process.exit(2);
  }
  const size = fs.statSync(file).size;
  if (size < HEADER_LEN + TAG_LEN) throw new Error('File is too small to be a backup');
  const fd = fs.openSync(file, 'r');
  const header = Buffer.alloc(HEADER_LEN);
  const tag = Buffer.alloc(TAG_LEN);
  fs.readSync(fd, header, 0, HEADER_LEN, 0);
  fs.readSync(fd, tag, 0, TAG_LEN, size - TAG_LEN);
  fs.closeSync(fd);
  const decipher = createBackupDecryptor(passphrase, header, tag);
  await pipeline(fs.createReadStream(file, { start: HEADER_LEN, end: size - TAG_LEN - 1 }), decipher, zlib.createGunzip(), process.stdout);
}

main().catch((e) => { console.error('Could not decrypt:', e instanceof Error ? e.message : e); process.exit(1); });
