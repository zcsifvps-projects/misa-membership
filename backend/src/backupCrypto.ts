import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto';

/**
 * Encrypted backup file layout (all binary):
 *   "MISABK1" (7 bytes) | salt (16) | iv (12) | AES-256-GCM ciphertext of the gzip-compressed SQL | auth tag (16)
 * The key is derived from the passphrase in BACKUP_ENCRYPTION_KEY with scrypt. Whoever has the file but not
 * the passphrase cannot read it, and any change to the file is detected when it is decrypted.
 */
export const MAGIC = Buffer.from('MISABK1');
export const TAG_LEN = 16;
export const HEADER_LEN = MAGIC.length + 16 + 12;

export function createBackupEncryptor(passphrase: string) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = scryptSync(passphrase, salt, 32);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  return { cipher, header: Buffer.concat([MAGIC, salt, iv]) };
}

export function createBackupDecryptor(passphrase: string, header: Buffer, tag: Buffer) {
  if (header.length < HEADER_LEN || !header.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('Not a MISA encrypted backup');
  const salt = header.subarray(MAGIC.length, MAGIC.length + 16);
  const iv = header.subarray(MAGIC.length + 16, HEADER_LEN);
  const decipher = createDecipheriv('aes-256-gcm', scryptSync(passphrase, salt, 32), iv);
  decipher.setAuthTag(tag);
  return decipher;
}

/** Minimum length for BACKUP_ENCRYPTION_KEY; shorter passphrases are rejected at backup time. */
export const MIN_PASSPHRASE_LENGTH = 16;
