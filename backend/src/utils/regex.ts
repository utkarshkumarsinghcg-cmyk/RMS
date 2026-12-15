/**
 * Escape user-provided search strings before constructing MongoDB $regex filters
 * to prevent ReDoS and regex syntax 500 errors (CWE-1333 / OWASP Input Validation).
 */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
