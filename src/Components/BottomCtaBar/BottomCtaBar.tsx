import styles from "./BottomCtaBar.module.scss";

interface BottomCtaBarProps {
  onOpenQuestions: () => void;
  /** v22: App.tsx's activeHand === "bar" — đã tìm ra manh mối (unlocked)
   * nhưng popup đang thu gọn. Bản cũ trỏ bàn tay vào badge của thanh chat
   * thu gọn (.barHint, đã bỏ cùng .bar); giờ thanh đó không còn nữa nên
   * phải trỏ vào ĐÚNG nút này, không thì bàn tay "bar" sẽ không có gì để
   * hiện — mất hẳn gợi ý quay lại trả lời. */
  showFoundHint?: boolean;
}

/**
 * v22: thanh CTA cố định ở đáy màn phone, THAY HẲN cho thanh chat thu gọn
 * cũ của EvidenceChat (preview câu hỏi + avatar, đã bỏ) — theo đúng yêu cầu
 * người dùng, chỉ còn ĐÚNG 1 nút "Open Questions" (không có Download nữa,
 * Download đã có sẵn ở TopBar phía trên rồi, không cần lặp lại ở đây).
 */
export default function BottomCtaBar({ onOpenQuestions, showFoundHint }: BottomCtaBarProps) {
  return (
    <div className={styles.bar}>
      <button type="button" className={styles.openQuestions} onClick={onOpenQuestions}>
        👀 Open Questions
        {showFoundHint && <span className={styles.barHint}>👆</span>}
      </button>
    </div>
  );
}
