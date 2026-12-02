import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ورود با شمارهٔ همراه',
  description:
    'ورود به فرانچایز پلاس با شمارهٔ همراه ایران و کد یک‌بارمصرف. حساب تازه در همین مرحله ساخته می‌شود.',
  alternates: { canonical: '/login/' },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
