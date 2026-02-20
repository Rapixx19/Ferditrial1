import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'The Brain',
};

export default function BrainLayout({ children }: { children: React.ReactNode }) {
  return children;
}
