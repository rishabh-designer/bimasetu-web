/** A page's header, footer and section bar. */
import { ReactNode } from 'react';
import { brand } from '../assets';
import { EMAIL } from '../content';
import styles from '../report.module.css';
import Lens from './Lens';

export const PageHead = ({ note }: { note: string }) => (
  <header className={styles.head}>
    <img src={brand['logo-header']} alt="BimaKavach" />
    <span>{note}</span>
  </header>
);

export const PageFoot = ({ title, page }: { title: string; page: number }) => (
  <footer className={styles.foot}>
    <img src={brand['irdai-lockup']} alt="IRDAI license no 901" />
    <span>
      Email us at <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
    </span>
    <span className={styles.pageNo}>
      {title} <Lens /> {String(page).padStart(3, '0')}
    </span>
  </footer>
);

export const SectionBar = ({ children }: { children: ReactNode }) => (
  <div className={styles.section}>
    {children}
    <div>
      <Lens />
      <Lens />
      <Lens />
    </div>
  </div>
);
