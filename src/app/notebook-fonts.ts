import { DM_Sans, Kalam, Source_Serif_4 } from 'next/font/google';

// Exam-notebook typography, shared by every page.
//   Kalam          -> headings, key terms and margin notes (handwritten)
//   DM Sans        -> body and UI copy; anything longer than a line or two
//   Source Serif 4 -> "printed" text: newspaper headlines on the homepage
const kalam = Kalam({
  variable: '--font-kalam',
  subsets: ['latin'],
  weight: ['400', '700'],
  display: 'swap',
});

const sourceSerif = Source_Serif_4({
  variable: '--font-print-face',
  subsets: ['latin'],
  display: 'swap',
  preload: false,
});

const dmSans = DM_Sans({
  variable: '--font-dmsans',
  subsets: ['latin'],
  display: 'swap',
});

export const notebookFontVars = `${kalam.variable} ${sourceSerif.variable} ${dmSans.variable}`;
