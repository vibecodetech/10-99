/**
 * Purpose: validate Cloudflare build commit identity against the checkout.
 * Pure release-tooling contract: reject malformed or conflicting supplied SHAs.
 * Consumer: preparePagesRelease.mjs; tests: tests/release-identity.mjs.
 */
export function validateBuildCommit(checkout, metadata = []) {
  const valid = value => typeof value === 'string' && /^[a-f0-9]{40}$/i.test(value);
  if (!valid(checkout)) throw Error('Invalid checkout commit identity');
  for (const value of metadata) {
    if (value === undefined) continue;
    if (!valid(value) || value.toLowerCase() !== checkout.toLowerCase())
      throw Error('Cloudflare build commit differs from checkout');
  }
  return checkout.toLowerCase();
}
