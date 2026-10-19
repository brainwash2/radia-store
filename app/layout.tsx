import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: 'RadiaStore - Boutique de mode en ligne en Algérie',
  description:
    'Mode pour femmes, hommes et enfants. Paiement à la livraison dans les {count} wilayas.',
  openGraph: {
    title: 'RadiaStore',
    description:
      'Boutique de mode en ligne en Algérie. Paiement à la livraison.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
