/**
 * Purpose: compare actual artifact content with a trusted manifest SHA-256.
 * Responsibility: byte and canonical JSON digest comparison only.
 * Non-responsibilities: network acquisition, cache mutation, manifest trust policy.
 * Invariants: unknown crypto support or missing/invalid checksum never passes.
 * Dependencies: browser Web Crypto via narcoIndexedDb's digest helper.
 * Limitation: the existing world format hashes compact JSON.stringify records.
 */
import {sha256HexBrowser} from './narcoIndexedDb.ts';

export async function verifyBytes(bytes: ArrayBuffer, expected: string): Promise<boolean> {
  return /^[a-f0-9]{64}$/i.test(expected) && (await sha256HexBrowser(bytes)) === expected.toLowerCase();
}

export async function verifyJsonPayload(payload: unknown, expected: string): Promise<boolean> {
  if (payload === null || payload === undefined) return false;
  return verifyBytes(new TextEncoder().encode(JSON.stringify(payload)).buffer, expected);
}
