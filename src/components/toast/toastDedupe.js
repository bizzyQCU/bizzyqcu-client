export function getToastDedupeKey(type, title, message, description) {
  const isPrimitive = (v) =>
    v === undefined || v === null || typeof v === 'string' || typeof v === 'number';
  if (!isPrimitive(title) || !isPrimitive(message) || !isPrimitive(description)) {
    return null;
  }
  const norm = (v) => (v === undefined || v === null ? '' : String(v).trim());
  return `${norm(type || 'info').toLowerCase()}::${norm(title)}::${norm(message)}::${norm(description)}`;
}
