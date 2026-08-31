import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://talentrank-ai.sites.openai.com'),
  title: 'TalentRank AI | Recruiting intelligence',
  description: 'Evidence-based candidate ranking and reusable talent pool search for recruiting teams.',
  openGraph: {
    title: 'TalentRank AI',
    description: 'Evidence-led recruiting intelligence for candidate ranking and reusable talent search.',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'TalentRank AI evidence-led recruiting intelligence' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TalentRank AI',
    description: 'Evidence-led recruiting intelligence for candidate ranking and reusable talent search.',
    images: ['/og.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
