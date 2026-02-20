import './global.css';
import { AdminAuthProvider } from '@/lib/hooks/use-admin-auth';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: {
    default: 'VECTERAI Admin',
    template: '%s - VECTERAI Admin',
  },
  description: 'Platform administration dashboard',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AdminAuthProvider>{children}</AdminAuthProvider>
      </body>
    </html>
  );
}
