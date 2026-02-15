const BRANCH_PREFIX = "fennec/";
const MAX_SLUG_LENGTH = 50;
const SHORT_HASH_LENGTH = 6;

/**
 * Generate a branch name from a thread title and ID.
 * Format: `fennec/<slugified-title>-<short-hash>`
 */
export function generateBranchName(
  threadTitle: string,
  threadId: string,
): string {
  const slug = slugify(threadTitle);
  const shortHash = threadId.replace(/-/g, "").slice(0, SHORT_HASH_LENGTH);
  const branchName = `${BRANCH_PREFIX}${slug}-${shortHash}`;
  return validateBranchName(branchName);
}

/**
 * Slugify a string for use in a git branch name.
 * Lowercase, replace non-alphanumeric with hyphens, collapse and trim hyphens.
 */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip diacritics
    .replace(/[^a-z0-9-]/g, "-") // replace non-alphanumeric
    .replace(/-{2,}/g, "-") // collapse multiple hyphens
    .replace(/^-|-$/g, "") // trim leading/trailing hyphens
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-$/, ""); // trim trailing hyphen after truncation
}

/**
 * Validate and sanitize a branch name against git naming rules.
 */
function validateBranchName(name: string): string {
  let sanitized = name
    .replace(/\.{2,}/g, ".") // no consecutive dots
    .replace(/\.lock$/g, "") // no .lock suffix
    .replace(/[~^:?*[\]\\]/g, "-") // no special git chars
    .replace(/\s+/g, "-") // no whitespace
    .replace(/@\{/g, "-") // no @{
    .replace(/\/\//g, "/") // no double slashes
    .replace(/\/$/g, "") // no trailing slash
    .replace(/\.$/g, ""); // no trailing dot

  if (!sanitized || sanitized === BRANCH_PREFIX) {
    sanitized = `${BRANCH_PREFIX}unnamed`;
  }

  return sanitized;
}
