import { Baloo_2, DM_Sans, Patrick_Hand } from 'next/font/google';

// Chalkboard theme typography (homepage only). Imported from the homepage so
// these files are only preloaded on routes that actually use them.
//   Baloo 2      -> display / section headlines
//   Patrick Hand -> handwritten accents (eyebrows, step titles, notes)
//   DM Sans      -> body and UI copy
const baloo = Baloo_2({
  variable: '--font-baloo',
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  display: 'swap',
});

const patrickHand = Patrick_Hand({
  variable: '--font-patrick',
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
});

const dmSans = DM_Sans({
  variable: '--font-dmsans',
  subsets: ['latin'],
  display: 'swap',
});

export const chalkFontVars = `${baloo.variable} ${patrickHand.variable} ${dmSans.variable}`;
