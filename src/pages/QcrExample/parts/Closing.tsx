/** The two closing pages: client logos and backers, then team, offices and the legal text. */
import { brand, privateImages } from '../assets';
import { EMAIL, LEGAL, OFFICES, TEAM } from '../content';
import styles from '../report.module.css';
import { SectionBar } from './Frame';
import Lens from './Lens';

export const hasTrusted = Boolean(privateImages['client-grid']);

export const Trusted = () => (
  <>
    <div className={styles.sectionWrap}>
      <SectionBar>Trusted by 5,000 Indian Businesses</SectionBar>
    </div>
    <img
      className={styles.trustedGrid}
      src={privateImages['client-grid']}
      alt="Client logos"
    />
    {privateImages.backers && (
      <img
        className={styles.backers}
        src={privateImages.backers}
        alt="Our backers"
      />
    )}
  </>
);

const initials = (name: string) =>
  name
    .split(/[ .]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('');

export const TeamAndLocations = () => (
  <>
    <div className={styles.sectionWrap}>
      <SectionBar>Team &amp; Locations</SectionBar>
    </div>
    <div className={styles.team}>
      {TEAM.map((p) => (
        <div className={styles.person} key={p.id}>
          {privateImages[p.id] ? (
            <img src={privateImages[p.id]} alt="" />
          ) : (
            <span className={styles.initials}>{initials(p.name)}</span>
          )}
          <span className={styles.name}>{p.name}</span>
          <span className={styles.role}>
            <Lens /> {p.role}
          </span>
        </div>
      ))}
    </div>
    <div className={styles.offices}>
      {OFFICES.map(([city, address]) => (
        <div key={city}>
          <h3>{city}</h3>
          <p>{address}</p>
        </div>
      ))}
      <div>
        <h3>Email</h3>
        <span className={styles.mail}>{EMAIL}</span>
      </div>
    </div>
    <div className={styles.legal}>
      <div>
        {LEGAL.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </div>
      <img src={brand['logo-footer']} alt="BimaKavach" />
    </div>
  </>
);
