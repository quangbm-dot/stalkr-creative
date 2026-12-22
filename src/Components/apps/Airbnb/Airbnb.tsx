import type { CaseConfig } from "../../../types/case";
import AppScreen from "../../PhoneFrame/AppScreen";
import Icon from "../../Icon/Icon";
import { iconHeartOutline } from "../../../Assets/Icons/icons";
import styles from "./Airbnb.module.scss";

interface AirbnbProps {
  caseData: CaseConfig;
  onBack: () => void;
  hintTargetId?: string;
  onFoundClue?: () => void;
}

export default function Airbnb({ caseData, onBack, hintTargetId, onFoundClue }: AirbnbProps) {
  const { name, listings } = caseData.airbnb;
  const hotIdx = hintTargetId !== undefined ? listings.findIndex((l) => l.title === hintTargetId) : -1;

  return (
    <AppScreen title="Nestly" onBack={onBack} theme="light">
      <div className={styles.search}>🔍 {name}</div>
      <div className={styles.feed}>
        {listings.map((l, i) => {
          const isHot = i === hotIdx;
          return (
            <div
              key={i}
              className={`${styles.card} ${isHot ? styles.hintRow : ""}`}
              data-hint={isHot ? "row-clue" : undefined}
              onClick={() => isHot && onFoundClue?.()}
            >
              <div className={styles.imageWrap}>
                <img className={styles.image} src={l.img} alt={l.title} />
                <span className={styles.heart}>
                  <Icon src={iconHeartOutline} size={18} />
                </span>
              </div>
              <div className={styles.row}>
                <span className={styles.title}>{l.title}</span>
                {l.rating && <span className={styles.rating}>★ {l.rating}</span>}
              </div>
              {l.subtitle && <div className={styles.subtitle}>{l.subtitle}</div>}
              {l.price && <div className={styles.price}>{l.price}</div>}
              {isHot && <span className={styles.hintHand}>👆</span>}
            </div>
          );
        })}
      </div>
    </AppScreen>
  );
}
