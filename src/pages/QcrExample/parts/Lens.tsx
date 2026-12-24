import styles from '../report.module.css';

/** The report's small lens mark (section bars, page numbers, team roles). */
export default function Lens() {
  return (
    <svg
      className={styles.lens}
      viewBox="0 0 30 12"
      fill="currentColor"
      aria-hidden
    >
      <path
        fillRule="evenodd"
        d="M5.2 4.6c.7 0 1.2-.5 1.2-1.2S6.9 2.2 7.6 2.2h2.6c.6 0 1.1-.5 1.1-1.1S11.8 0 12.4 0h4.8c.6 0 1.1.5 1.1 1.1s.5 1.1 1.1 1.1h3.1c.7 0 1.2.5 1.2 1.2s.5 1.2 1.2 1.2h3.2c.8 0 1.4.6 1.4 1.4s-.6 1.4-1.4 1.4h-3.2c-.7 0-1.2.5-1.2 1.2s-.5 1.2-1.2 1.2h-3.1c-.6 0-1.1.5-1.1 1.1s-.5 1.1-1.1 1.1h-4.8c-.6 0-1.1-.5-1.1-1.1s-.5-1.1-1.1-1.1H7.6c-.7 0-1.2-.5-1.2-1.2s-.5-1.2-1.2-1.2H1.4C.6 7.4 0 6.8 0 6s.6-1.4 1.4-1.4h3.8ZM12 6c0 .7.5 1.2 1.2 1.2h3.3c.7 0 1.2-.5 1.2-1.2s-.5-1.2-1.2-1.2h-3.3C12.5 4.8 12 5.3 12 6Z"
      />
    </svg>
  );
}
