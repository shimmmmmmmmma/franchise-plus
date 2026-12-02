import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'حساب من',
  description:
    'وضعیت حساب، نقش‌های تخصیص‌یافته و انتخاب نقش فعال در فرانچایز پلاس.',
  alternates: { canonical: '/account/' },
  robots: { index: false, follow: false },
};

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return children;
}
