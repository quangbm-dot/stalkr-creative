import styles from "./BottomCtaBar.module.scss";

interface BottomCtaBarProps {
  onOpenQuestions: () => void;
}

/**
 * v22: thanh CTA cố định ở đáy màn phone, THAY HẲN cho thanh chat thu gọn
 * cũ của EvidenceChat (preview câu hỏi + avatar, đã bỏ) — theo đúng yêu cầu
 * người dùng, chỉ còn ĐÚNG 1 nút "Open Questions" (không có Download nữa,
 * Download đã có sẵn ở TopBar phía trên rồi, không cần lặp lại ở đây).
 */
export default function BottomCtaBar({ onOpenQuestions }: BottomCtaBarProps) {
  return (
    <div className={styles.bar}>
      <button type="button" className={styles.openQuestions} onClick={onOpenQuestions}>
        👀 Open Questions
      </button>
    </div>
  );
}
