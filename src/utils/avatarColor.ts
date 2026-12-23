const AVATAR_PALETTE = [
  "#FF6B6B",
  "#FD9644",
  "#F6C945",
  "#51CF66",
  "#20C997",
  "#22B8CF",
  "#4DABF7",
  "#7C83FD",
  "#9775FA",
  "#E64980",
];

/** Màu nền ổn định cho avatar chữ cái, chọn theo tên (cùng tên luôn ra cùng
 *  màu) — tránh việc mọi avatar đều dùng chung 1 màu xanh tĩnh. */
export function avatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}
