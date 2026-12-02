import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth-mongo';

export const metadata: Metadata = {
  title: 'Midnight Cravings — AI Poster Studio',
  description: 'AI-powered restaurant poster creation studio for Midnight Cravings',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
