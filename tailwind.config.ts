/** @type {import('tailwindcss').Config} */
import plugin from 'tailwindcss/plugin';
import { colors } from './src/theme/colors';
import { typographyStyles } from './src/styles/typography';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // no Regular in the type system: font-normal (and anything lighter) is Medium
      fontWeight: {
        thin: '500',
        extralight: '500',
        light: '500',
        normal: '500',
      },
      colors,
      fontFamily: {
        display: ['Instrument Serif', 'Georgia', 'serif'],
        sans: [
          'Anek Latin',
          'ui-sans-serif',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      // the type scale: 16px body; xs is 12px
      fontSize: {
        ...typographyStyles,
        xs: ['0.75rem', { lineHeight: '1.125rem' }],
        sm: ['0.875rem', { lineHeight: '1.35rem' }],
        base: ['1rem', { lineHeight: '1.55rem' }],
        lg: ['1.125rem', { lineHeight: '1.6rem' }],
      },
      // CSS variables (styles/globals.css) so Safari, which can't draw the squircle, gets tighter plain corners
      borderRadius: {
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        '2xl': 'var(--radius-2xl)',
        '3xl': 'var(--radius-3xl)',
      },
      // the 0.5px hairline border the BimaEndorse shell uses on cards and small buttons
      borderWidth: {
        hairline: '0.5px',
      },
      // 18px: BimaEndorse's small square buttons (the queue navigator's chevrons)
      spacing: {
        4.5: '1.125rem',
      },
      // -0.01em: BimaEndorse's 14px labels (-0.14px)
      letterSpacing: {
        snug: '-0.01em',
      },
      // BimaEndorse's alpha tints, for colour modifiers like bg-side-cta/2: a field's wash (2%),
      // a working button (8%), a disabled button's fill (24%), placeholder text (48%), its border (56%)
      opacity: {
        2: '0.02',
        8: '0.08',
        24: '0.24',
        48: '0.48',
        56: '0.56',
      },
      boxShadow: {
        card: 'none',
        // the soft lift under the white page panel and floating menus
        panel: '0 2px 8px rgba(28, 27, 31, 0.06)',
        // the admin tiles' hover: a soft brand-violet glow (cta #4100CF at 25%)
        glow: '0 0 6px #4100cf40',
        // the same glow, wider: the admin console tiles (Figma 1769:65871)
        'glow-lg': '0 0 12px #4100cf40',
        // BimaNetra's --shadow-raised: a dropdown's floating option list
        raised: '0 0 12px rgba(169, 172, 177, 0.24)',
      },
      // BimaEndorse's one easing (MOTION_AND_SQUIRCLE.md), the easeOutQuint curve
      transitionTimingFunction: {
        'out-quint': 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [
    // is-hover / is-focus: a state on hover or keyboard focus, or pinned with data-look="hover|focus"
    // (the dev button gallery shows every state side by side). Focus comes second, so it wins over hover.
    plugin(({ addVariant }) => {
      addVariant('is-hover', ['&:hover', '&[data-look=hover]']);
      addVariant('is-focus', ['&:focus-visible', '&[data-look=focus]']);
    }),
  ],
};
