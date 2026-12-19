import type { Analysis, Claim } from './types.ts';

/** Brief instructions count toward budgets, but stay out of removal and paid review. */
export function isShortProse(claim: Claim): boolean {
  return claim.kind === 'prose-section' && claim.chars < 40;
}

/** Claims eligible for the dead-share denominator, shared by analysis and reports. */
export function deadShareClaims(a: Pick<Analysis, 'claims' | 'evidence'>) {
  return a.claims.filter((claim) => {
    if (isShortProse(claim)) return false;
    const ev = a.evidence.get(claim.id);
    return claim.alwaysOnTokens > 0 && !(claim.kind === 'command' && ev?.tier === 'none' && ev.verdict === 'unproven');
  });
}
