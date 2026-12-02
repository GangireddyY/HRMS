/** Title without a leading emoji when we already show it as a large icon. */
export function wishTitleText(title: string, emoji?: string | null): string {
  let t = title.trim();
  if (emoji) {
    const prefixed = `${emoji} `;
    if (t.startsWith(prefixed)) return t.slice(prefixed.length).trim();
    if (t.startsWith(emoji)) return t.slice(emoji.length).trim();
  }
  // Strip any leading emoji / symbol run (cake, party, festival icons, etc.).
  return t.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D]+\s*/u, '').trim() || title;
}
