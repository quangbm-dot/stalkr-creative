import styles from "./Icon.module.scss";

interface IconProps {
  src: string;
  size: number;
  className?: string;
}

export default function Icon({ src, size, className }: IconProps) {
  return (
    <span
      className={`${styles.icon} ${className ?? ""}`}
      style={{
        width: size,
        height: size,
        WebkitMaskImage: `url(${src})`,
        maskImage: `url(${src})`,
      }}
    />
  );
}
