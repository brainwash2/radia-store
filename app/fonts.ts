import { Cairo } from 'next/font/google';

export const fontCairo = Cairo({
  subsets: ['arabic', 'latin'],
  variable: '--font-cairo',
  display: 'swap',
});
