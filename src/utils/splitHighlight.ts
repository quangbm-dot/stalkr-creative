/** Tách `text` theo các đoạn cần tô nổi bật trong `phrases` (khớp nguyên
 *  văn, bôi hết mọi lần xuất hiện) — trả về mảng đoạn kèm cờ `hit` để nơi
 *  gọi tự quyết định style bọc quanh (bold, tô vàng...). */
export function splitHighlight(text: string, phrases?: string[]): { text: string; hit: boolean }[] {
  if (!phrases || phrases.length === 0) return [{ text, hit: false }];
  const pattern = new RegExp(`(${phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g");
  return text.split(pattern).map((part) => ({ text: part, hit: phrases.includes(part) }));
}
