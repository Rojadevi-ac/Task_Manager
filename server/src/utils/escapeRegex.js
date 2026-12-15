/**
 * Escape special regular-expression characters in user search input
 * to prevent invalid MongoDB $regex queries or ReDoS backtracking.
 */
const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { escapeRegex };
