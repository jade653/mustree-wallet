/**
 * Password encryption for the recovery phrase (Web Crypto only, no extra dependencies).
 *
 * - Key: PBKDF2-SHA256 over the password with a random 16-byte salt.
 * - Cipher: AES-256-GCM with a random 12-byte IV. GCM's tag also tells a wrong password
 *   apart from a right one: decryption simply fails.
 * - A new salt and IV are made every time something is encrypted.
 *
 * Only the encrypted vault is written to disk. The derived key is kept in memory-only
 * session storage while unlocked so the service worker can restart without asking again.
 */

/** OWASP's 2023 recommendation for PBKDF2-HMAC-SHA256. */
const ITERATIONS = 600_000;

export interface EncryptedVault {
  version: 1;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string; // base64
  iv: string; // base64
  data: string; // base64 ciphertext + GCM tag
}

export class WrongPasswordError extends Error {
  constructor() {
    super('wrong password');
    this.name = 'WrongPasswordError';
  }
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    true, // exportable, so it can sit in session storage while unlocked
    ['encrypt', 'decrypt'],
  );
}

async function exportKey(key: CryptoKey): Promise<string> {
  return toBase64(new Uint8Array(await crypto.subtle.exportKey('raw', key)));
}

async function importKey(raw: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', fromBase64(raw), 'AES-GCM', false, ['decrypt']);
}

async function decrypt(vault: EncryptedVault, key: CryptoKey): Promise<string> {
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(vault.iv) },
      key,
      fromBase64(vault.data),
    );
    return decoder.decode(plain);
  } catch {
    throw new WrongPasswordError();
  }
}

/** Encrypts `secret` with `password`. Returns the vault and the session key that opens it. */
export async function encryptVault(
  secret: string,
  password: string,
): Promise<{ vault: EncryptedVault; sessionKey: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, ITERATIONS);
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(secret)));
  return {
    vault: {
      version: 1,
      kdf: 'PBKDF2-SHA256',
      iterations: ITERATIONS,
      salt: toBase64(salt),
      iv: toBase64(iv),
      data: toBase64(data),
    },
    sessionKey: await exportKey(key),
  };
}

/** Throws WrongPasswordError. */
export async function openVaultWithPassword(
  vault: EncryptedVault,
  password: string,
): Promise<{ secret: string; sessionKey: string }> {
  const key = await deriveKey(password, fromBase64(vault.salt), vault.iterations);
  const secret = await decrypt(vault, key);
  return { secret, sessionKey: await exportKey(key) };
}

/** Opens the vault with the key kept in session storage while unlocked. */
export async function openVaultWithSessionKey(vault: EncryptedVault, sessionKey: string): Promise<string> {
  return decrypt(vault, await importKey(sessionKey));
}
