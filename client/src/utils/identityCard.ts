// Keep the same privacy boundary in previews and prints if the browser still has an older response.
export function maskedIdentityCard(value?: string | null): string {
  if (!value?.trim()) return '';
  const compact = value.replace(/[\s.-]/g, '');
  if (/^(?:\*{5}|\*{8})\d{4}$/.test(compact)) return compact;
  if (!/^\d{9}(?:\d{3})?$/.test(compact)) return '********';
  return '*'.repeat(compact.length - 4) + compact.slice(-4);
}
