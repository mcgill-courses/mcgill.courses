import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { vi } from 'vitest';

import { api } from '../lib/api';
import type { Review } from '../lib/types';
import QueryProvider from '../providers/query-provider';
import { renderWithRouter } from '../testing/router-wrapper';
import { Reviews } from './reviews';

vi.mock('../components/layout', () => ({
  Layout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../lib/api', () => ({ api: { getReviews: vi.fn() } }));

const renderReviews = () =>
  renderWithRouter(
    <HelmetProvider>
      <QueryProvider>
        <Reviews />
      </QueryProvider>
    </HelmetProvider>
  );

const review = (id: number): Review => ({
  content: `foo ${id}`,
  courseId: 'COMP202',
  difficulty: 3,
  instructors: ['bar'],
  likes: 0,
  rating: 4,
  timestamp: '1700000000000',
  userId: String(id),
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('retries the first page and handles an empty feed', async () => {
  const user = userEvent.setup();

  vi.mocked(api.getReviews)
    .mockRejectedValueOnce(new Error('foo'))
    .mockResolvedValueOnce({ reviews: [], uniqueUserCount: 0 });

  renderReviews();

  await user.click(await screen.findByRole('button', { name: 'Try again' }));

  expect(await screen.findByText('No reviews yet.')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('keeps loaded reviews and the first page count when retrying the next page', async () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(
        private callback: (entries: { isIntersecting: boolean }[]) => void
      ) {}

      observe() {
        this.callback([{ isIntersecting: true }]);
      }

      disconnect() {}
    }
  );

  const user = userEvent.setup();
  const reviews = Array.from({ length: 20 }, (_, i) => review(i));

  vi.mocked(api.getReviews)
    .mockResolvedValueOnce({ reviews, uniqueUserCount: 1234 })
    .mockRejectedValueOnce(new Error('foo'))
    .mockResolvedValueOnce({ reviews: [review(20)] });

  renderReviews();

  const retry = await screen.findByRole('button', { name: 'Try again' });

  expect(screen.getByText('foo 0')).toBeInTheDocument();

  await user.click(retry);

  expect(
    await screen.findByText('No more reviews to show')
  ).toBeInTheDocument();

  expect(
    screen.getAllByText(/^foo \d+$/).map((node) => node.textContent)
  ).toEqual([...reviews, review(20)].map(({ content }) => content));

  expect(
    screen.getByText(/1,234 verified McGill students/)
  ).toBeInTheDocument();

  expect(screen.getAllByRole('link', { name: 'COMP 202' })[0]).toHaveAttribute(
    'href',
    '/course/comp-202'
  );

  expect(
    vi.mocked(api.getReviews).mock.calls.map(([params]) => params)
  ).toEqual([
    { limit: 20, offset: 0, sorted: true, withUserCount: true },
    { limit: 20, offset: 20, sorted: true, withUserCount: false },
    { limit: 20, offset: 20, sorted: true, withUserCount: false },
  ]);
});
