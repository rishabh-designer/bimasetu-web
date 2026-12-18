// No Regular in the type system (Medium, Semibold, Bold only): the base sizes are Medium.
import { KeyValuePair, ResolvableTo } from 'tailwindcss/types/config';

export const typographyStyles:
  | ResolvableTo<
      KeyValuePair<
        string,
        | string
        | [fontSize: string, lineHeight: string]
        | [
            fontSize: string,
            configuration: Partial<{
              lineHeight: string;
              letterSpacing: string;
              fontWeight: string | number;
            }>,
          ]
      >
    >
  | undefined = {
  // Display Large
  'd-lg': [
    '2.25rem',
    { lineHeight: '2.75rem', letterSpacing: '-0.02em', fontWeight: '500' },
  ],
  'd-lg-md': [
    '2.25rem',
    { lineHeight: '2.75rem', letterSpacing: '-0.02em', fontWeight: '500' },
  ],
  'd-lg-sb': [
    '2.25rem',
    { lineHeight: '2.75rem', letterSpacing: '-0.02em', fontWeight: '600' },
  ],
  'd-lg-b': [
    '2.25rem',
    { lineHeight: '2.75rem', letterSpacing: '-0.02em', fontWeight: '700' },
  ],

  // Display Medium
  'd-md': ['1.875rem', { lineHeight: '2.375rem', fontWeight: '500' }],
  'd-md-md': ['1.875rem', { lineHeight: '2.375rem', fontWeight: '500' }],
  'd-md-sb': ['1.875rem', { lineHeight: '2.375rem', fontWeight: '600' }],
  'd-md-b': ['1.875rem', { lineHeight: '2.375rem', fontWeight: '700' }],

  // Display Small
  'd-sm': ['1.5rem', { lineHeight: '2rem', fontWeight: '500' }],
  'd-sm-md': ['1.5rem', { lineHeight: '2rem', fontWeight: '500' }],
  'd-sm-sb': ['1.5rem', { lineHeight: '2rem', fontWeight: '600' }],
  'd-sm-b': ['1.5rem', { lineHeight: '2rem', fontWeight: '700' }],

  // Display XS
  'd-xs': ['1.25rem', { lineHeight: '1.5rem', fontWeight: '500' }],
  'd-xs-md': ['1.25rem', { lineHeight: '1.5rem', fontWeight: '500' }],
  'd-xs-sb': [
    '2rem',
    { lineHeight: '2.3rem', letterSpacing: '-0.4px', fontWeight: '700' },
  ],
  'd-xs-b': ['1.25rem', { lineHeight: '1.5rem', fontWeight: '700' }],

  // Text XL
  xl: ['1.125rem', { lineHeight: '1.75rem', fontWeight: '500' }],
  'xl-md': ['1.125rem', { lineHeight: '1.75rem', fontWeight: '500' }],
  'xl-sb': ['1.125rem', { lineHeight: '1.75rem', fontWeight: '600' }],
  'xl-b': ['1.125rem', { lineHeight: '1.75rem', fontWeight: '700' }],

  // Text LG (should be 1.25rem/1.75rem)
  lg: ['1.25rem', { lineHeight: '1.75rem', fontWeight: '500' }],
  'lg-md': ['1.25rem', { lineHeight: '1.75rem', fontWeight: '500' }],
  'lg-sb': ['1.25rem', { lineHeight: '1.75rem', fontWeight: '600' }],
  'lg-b': ['1.25rem', { lineHeight: '1.75rem', fontWeight: '700' }],

  // Text MD (should be 1rem/1.5rem)
  md: ['1rem', { lineHeight: '1.5rem', fontWeight: '500' }],
  'md-md': ['1rem', { lineHeight: '1.5rem', fontWeight: '500' }],
  'md-sb': ['1.125rem', { lineHeight: '1.55rem', fontWeight: '650' }],
  'md-b': ['1rem', { lineHeight: '1.5rem', fontWeight: '700' }],

  // Text SM (should be 0.875rem/1.25rem)
  sm: ['0.875rem', { lineHeight: '1.25rem', fontWeight: '500' }],
  'sm-md': ['0.875rem', { lineHeight: '1.25rem', fontWeight: '500' }],
  'sm-sb': ['0.875rem', { lineHeight: '1.25rem', fontWeight: '600' }],
  'sm-b': ['0.875rem', { lineHeight: '1.25rem', fontWeight: '700' }],

  // Text XS (should be 0.75rem/1.125rem)
  xs: ['0.75rem', { lineHeight: '1.125rem', fontWeight: '500' }],
  'xs-md': ['0.75rem', { lineHeight: '1.125rem', fontWeight: '500' }],
  'xs-sb': ['0.75rem', { lineHeight: '1.125rem', fontWeight: '600' }],
  'xs-b': ['0.75rem', { lineHeight: '1.125rem', fontWeight: '700' }],

  // Text XXS (0.625rem / 10px)
  xxs: ['0.625rem', { lineHeight: '0.875rem', fontWeight: '500' }],
  'xxs-md': ['0.625rem', { lineHeight: '0.875rem', fontWeight: '500' }],
  'xxs-sb': ['0.625rem', { lineHeight: '0.875rem', fontWeight: '600' }],
  'xxs-b': ['0.625rem', { lineHeight: '0.875rem', fontWeight: '700' }],

  // Headline Large - Roboto 32/40 . 0
  'h-lg': [
    '2rem',
    { lineHeight: '2.5rem', letterSpacing: '0rem', fontWeight: '500' },
  ], // 32px/40px/0px
  // Headline Medium - Roboto 28/36 . 0
  'h-md': [
    '1.75rem',
    { lineHeight: '2.25rem', letterSpacing: '0rem', fontWeight: '500' },
  ], // 28px/36px/0px
  // Headline Small - Roboto 24/32 . 0
  'h-sm': [
    '1.5rem',
    { lineHeight: '2rem', letterSpacing: '0rem', fontWeight: '500' },
  ], // 24px/32px/0px

  // Label Large Single Line - Avenir Medium 14/14 . +0.4
  'l-lg-single': [
    '0.875rem',
    {
      lineHeight: '0.875rem',
      letterSpacing: '0.025rem',
      fontWeight: '500',
    },
  ], // 14px/14px/+0.4px
  // Label Large - Avenir Medium 14/20 . +0.1
  'l-lg': [
    '0.875rem',
    {
      lineHeight: '1.25rem',
      letterSpacing: '0.00625rem',
      fontWeight: '500',
    },
  ], // 14px/20px/+0.1px
  // Label Medium Single Line - Avenir Medium 12/12 . +0.1
  'l-md-single': [
    '0.75rem',
    {
      lineHeight: '0.75rem',
      letterSpacing: '0.00625rem',
      fontWeight: '500',
    },
  ], // 12px/12px/+0.1px
  // Label Medium - Avenir Medium 12/16 . +0.5
  'l-md': [
    '0.75rem',
    {
      lineHeight: '1rem',
      letterSpacing: '0.03125rem',
      fontWeight: '500',
    },
  ], // 12px/16px/+0.5px
  // Label Small Single Line - Avenir Medium 10/10 . -0.1
  'l-sm-single': [
    '0.625rem',
    {
      lineHeight: '0.625rem',
      letterSpacing: '0.00625rem',
      fontWeight: '500',
    },
  ], // 10px/10px/-0.1px
  // Label Small - Avenir Medium 10/14 . 0
  'l-sm': [
    '0.625rem',
    { lineHeight: '0.875rem', letterSpacing: '0rem', fontWeight: '500' },
  ], // 10px/14px/0px

  // Label Large Single Line - Avenir Heavy 14/14 . +0.4
  'lp-lg-single': [
    '0.875rem',
    {
      lineHeight: '0.875rem',
      letterSpacing: '0.025rem',
      fontWeight: '800',
    },
  ], // 14px/14px/+0.4px
  // Label Large - Avenir Heavy 14/20 . +0.1
  'lp-lg': [
    '0.875rem',
    {
      lineHeight: '1.25rem',
      letterSpacing: '0.00625rem',
      fontWeight: '800',
    },
  ], // 14px/20px/+0.1px
  // Label Medium Single Line - Avenir Heavy 12/12 . +0.1
  'lp-md-single': [
    '0.75rem',
    {
      lineHeight: '0.75rem',
      letterSpacing: '0.00625rem',
      fontWeight: '800',
    },
  ], // 12px/12px/+0.1px
  // Label Medium - Avenir Heavy 12/16 . +0.5
  'lp-md': [
    '0.75rem',
    {
      lineHeight: '1rem',
      letterSpacing: '0.03125rem',
      fontWeight: '800',
    },
  ], // 12px/16px/+0.5px
  // Label Small Single Line - Avenir Heavy 10/10 . -0.1
  'lp-sm-single': [
    '0.625rem',
    {
      lineHeight: '0.625rem',
      letterSpacing: '0.00625rem',
      fontWeight: '800',
    },
  ], // 10px/10px/-0.1px
  // Label Small - Avenir Heavy 10/14 . 0
  'lp-sm': [
    '0.625rem',
    { lineHeight: '0.875rem', letterSpacing: '0rem', fontWeight: '800' },
  ], // 10px/14px/0px

  // Body Large - Avenir Medium 16/24 . +0.5
  'b-lg': [
    '1rem',
    {
      lineHeight: '1.5rem',
      letterSpacing: '0.03125rem',
      fontWeight: '500',
    },
  ], // 16px/24px/+0.5px
  // Body Medium - Avenir Medium 14/20 . +0.25
  'b-md': [
    '0.875rem',
    {
      lineHeight: '1.25rem',
      letterSpacing: '0.015625rem',
      fontWeight: '500',
    },
  ], // 14px/20px/+0.25px
  // Body Small - Avenir Medium 12/16 . +0.4
  'b-sm': [
    '0.75rem',
    { lineHeight: '1rem', letterSpacing: '0.025rem', fontWeight: '500' },
  ], // 12px/16px/+0.4px

  // Body Large - Avenir Heavy 16/24 . +0.5
  'bp-lg': [
    '1rem',
    {
      lineHeight: '1.5rem',
      letterSpacing: '0.03125rem',
      fontWeight: '800',
    },
  ], // 16px/24px/+0.5px
  // Body Medium - Avenir Heavy 14/20 . +0.25
  'bp-md': [
    '0.875rem',
    {
      lineHeight: '1.25rem',
      letterSpacing: '0.015625rem',
      fontWeight: '800',
    },
  ], // 14px/20px/+0.25px
  // Body Small - Avenir Heavy 12/16 . +0.4
  'bp-sm': [
    '0.75rem',
    { lineHeight: '1rem', letterSpacing: '0.025rem', fontWeight: '800' },
  ], // 12px/16px/+0.4px

  // Title Large Single Line - Avenir Medium 22/22 . 0
  't-lg-s': [
    '1.375rem',
    { lineHeight: '1.375rem', letterSpacing: '0rem', fontWeight: '500' },
  ], // 22px/22px/0px
  // Title Large - Avenir Medium 22/28 . 0
  't-lg': [
    '1.375rem',
    { lineHeight: '1.75rem', letterSpacing: '0rem', fontWeight: '500' },
  ], // 22px/28px/0px
  // Title Medium Single Line - Avenir Medium 16/16 . +0.15
  't-md-s': [
    '1rem',
    {
      lineHeight: '1rem',
      letterSpacing: '0.009375rem',
      fontWeight: '500',
    },
  ], // 16px/16px/+0.15px
  // Title Medium - Avenir Medium 16/24 . +0.15
  't-md': [
    '1rem',
    {
      lineHeight: '1.5rem',
      letterSpacing: '0.009375rem',
      fontWeight: '500',
    },
  ], // 16px/24px/+0.15px
  // Title Small Single Line - Avenir Medium 14/14 . +0.1
  't-sm-s': [
    '0.875rem',
    {
      lineHeight: '0.875rem',
      letterSpacing: '0.00625rem',
      fontWeight: '500',
    },
  ], // 14px/14px/+0.1px
  // Title Small - Avenir Medium 14/20 . +0.1
  't-sm': [
    '0.875rem',
    {
      lineHeight: '1.25rem',
      letterSpacing: '0.00625rem',
      fontWeight: '500',
    },
  ], // 14px/20px/+0.1px

  // Title Large Single Line - Avenir Heavy 22/22 . 0
  'tp-lg-s': [
    '1.375rem',
    { lineHeight: '1.375rem', letterSpacing: '0rem', fontWeight: '800' },
  ], // 22px/22px/0px
  // Title Large - Avenir Heavy 22/28 . 0
  'tp-lg': [
    '1.375rem',
    { lineHeight: '1.75rem', letterSpacing: '0rem', fontWeight: '800' },
  ], // 22px/28px/0px
  // Title Medium Single Line - Avenir Heavy 16/16 . +0.15
  'tp-md-s': [
    '1rem',
    {
      lineHeight: '1rem',
      letterSpacing: '0.009375rem',
      fontWeight: '800',
    },
  ], // 16px/16px/+0.15px
  // Title Medium - Avenir Heavy 16/24 . +0.15
  'tp-md': [
    '1rem',
    {
      lineHeight: '1.5rem',
      letterSpacing: '0.009375rem',
      fontWeight: '800',
    },
  ], // 16px/24px/+0.15px
  // Title Small Single Line - Avenir Heavy 14/14 . +0.1
  'tp-sm-s': [
    '0.875rem',
    {
      lineHeight: '0.875rem',
      letterSpacing: '0.00625rem',
      fontWeight: '800',
    },
  ], // 14px/14px/+0.1px
  // Title Small - Avenir Heavy 14/20 . +0.1
  'tp-sm': [
    '0.875rem',
    {
      lineHeight: '1.25rem',
      letterSpacing: '0.00625rem',
      fontWeight: '800',
    },
  ], // 14px/20px/+0.1px
};
