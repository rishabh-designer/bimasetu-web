/**
 * The prototype's palette (BimaSetu v75): violet primary, ink greys, a grey shell behind white pages,
 * orange for the wordmark and avatars. Scales keep their old step names so every screen picks it up.
 */
/** BimaNetra's success green: the online dot, and the tick on a done step */
const SUCCESS = '#00B200';

export const colors = {
  shell: '#EEF0F4',
  bar: '#F6F7F9',
  orange: '#F97316',
  /** the BimaEndorse shell: grey canvas, icon rail, white panel with a grey top bar */
  side: {
    canvas: '#F4F5F6',
    ink: '#1C1D1F',
    muted: '#6F7378',
    line: '#D5D5D5',
    card: '#E6E8EA',
    panel: '#ECECF1',
    bar: '#F4F5F6',
    active: '#FFE9D3',
    accent: '#FF7700',
    focus: '#D1C6FF',
    cta: '#4100CF',
    faint: '#A9ACB1',
    online: SUCCESS,
    /** BimaNetra's success set (--color-success, -border, -subtle): a done step's tick, border and fill */
    success: SUCCESS,
    'success-border': '#A9EAA2',
    'success-subtle': '#ECFBEA',
    /** BimaNetra's --color-divider: the border of a step not reached yet */
    divider: '#D2D5D8',
    /** BimaEndorse's ink/soft: icons on small neutral buttons (the queue navigator's chevrons) */
    'ink-soft': '#4A4A52',
    /** BimaEndorse's label/brand/brand-primary-muted: the queue navigator's code, tile text on hover */
    'brand-muted': '#9082B3',
    /** the sign-out icon at the end of the user row (Figma 1710:61019) */
    'signout-ink': '#2E0FA0',
    track: '#F4F1FF',
    /** the Renewals count badge; also BimaEndorse's interactive-input/input-field/stroke/error, a field's red underline */
    alert: '#F10000',
    /** BimaEndorse's label/semantic/error: a required field's star and its error message */
    'error-ink': '#CF0000',
    // BimaEndorse's status label colours (status.red / status.yellow): the renewals pop-up's countdowns
    'label-error': '#DC2626',
    'label-caution': '#B7791F',
    /** BimaEndorse's button/primary/stroke/primary/clicked: a filled button's border while it works */
    'cta-pressed': '#E8E2FF',
  },
  /** The quote comparison report (QCR) only: greys, gold and tints of its Figma design. */
  qcr: {
    soft: '#7E838B',
    disabled: '#BEC2C6',
    gold: '#B38F0A',
    pill: '#FFCF0E',
    'pill-line': '#FFE890',
    'head-text': '#DBD7EA',
    'banner-line': '#FFD2A8',
    'banner-tint': '#FFF6ED',
    rule: '#E8E2FF',
  },
  neutral: {
    0: '#FFFFFF',
    25: '#FAFAFC',
    50: '#F6F7F9',
    100: '#F2F3F7',
    200: '#E8EAF0',
    300: '#D6DAE4',
    400: '#9A9AB0',
    500: '#7A7A92',
    600: '#5A5A72',
    700: '#45455E',
    800: '#2C2B45',
    900: '#171630',
  },
  primary: {
    0: '#F6F3FE',
    25: '#EFEAFD',
    50: '#E4DCFC',
    100: '#D9CEFA',
    200: '#B5A1F2',
    300: '#7F5FE6',
    400: '#4318D4',
    500: '#3812BA',
    600: '#2E0FA0',
    700: '#240C7D',
    800: '#1A0959',
    900: '#100536',
  },
  blue: {
    50: '#EBF2FE',
    200: '#CADDFA',
    600: '#175CD3',
  },
  error: {
    25: '#FFFBFA',
    50: '#FEF0EF',
    100: '#FEE4E2',
    200: '#FBD9D5',
    300: '#FDA29B',
    400: '#F97066',
    500: '#F04438',
    600: '#D92D20',
    700: '#B42318',
    800: '#912018',
    900: '#7A271A',
  },
  warning: {
    25: '#FFFCF5',
    50: '#FEF6E7',
    100: '#FDEFD2',
    200: '#F7E3BE',
    300: '#F7E3BE',
    400: '#FDB022',
    500: '#F79009',
    600: '#DC6803',
    700: '#B54708',
    800: '#93370D',
    900: '#7A2E0E',
  },
  success: {
    25: '#F4FBF7',
    50: '#E9F7EF',
    100: '#D3F0DF',
    200: '#BDE6CE',
    300: '#6CE9A6',
    400: '#32D583',
    500: '#12B76A',
    600: '#0B7A48',
    700: '#0B7A48',
    800: '#05603A',
    900: '#054F31',
  },
};
