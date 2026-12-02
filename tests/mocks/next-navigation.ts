import { vi } from 'vitest';

export const routerMock = {
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  prefetch: vi.fn(),
};

export function useRouter() {
  return routerMock;
}

export function usePathname() {
  return '/';
}

export function notFound(): never {
  throw new Error('notFound() was called in a non-production UI test.');
}
