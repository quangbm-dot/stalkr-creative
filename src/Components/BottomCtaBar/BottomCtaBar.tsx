import openLinkApp from "../../services/AdController";
import styles from "./BottomCtaBar.module.scss";

interface BottomCtaBarProps {
  onOpenQuestions: () => void;
}

/**
 * v22: thanh CTA riêng, cố định ở đáy màn hình phone — người dùng yêu cầu
 * thêm lại theo đúng khung tham khảo (2 nút cạnh nhau): bên trái vẫn là
 * "Download" (giống hệt nút trong TopBar, cùng hành động openLinkApp), bên
 * phải "👀 Open Questions" mở thẳng tới câu hỏi hiện tại (chatExpanded) —
 * KHÔNG thay cho .bar thu gọn có sẵn của EvidenceChat (xem comment PhoneFrame
 * .ctaBar), chỉ là lối vào thứ 2, tách biệt, đứng yên không đổi theo state
 * câu hỏi.
 */
export default function BottomCtaBar({ onOpenQuestions }: BottomCtaBarProps) {
  return (
    <div className={styles.bar}>
      <button type="button" className={styles.download} onClick={openLinkApp}>
        ⬇ Download
      </button>
      <button type="button" className={styles.openQuestions} onClick={onOpenQuestions}>
        👀 Open Questions
      </button>
    </div>
  );
}
