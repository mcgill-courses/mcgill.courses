import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

import { api } from '../lib/api';
import type { Review } from '../lib/types';
import { Profile } from './profile';

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

const renderProfile = () => {
  const queryClient = createTestQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <Profile />
      </MemoryRouter>
    </QueryClientProvider>
  );
};

vi.mock('../components/layout', () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('../hooks/use-auth', () => ({
  useAuth: () => ({ id: 'user-1', mail: 'user@example.com' }),
}));

vi.mock('../lib/api', () => ({
  api: {
    getReviews: vi.fn(),
    getLikedReviews: vi.fn(),
    getSubscriptions: vi.fn(),
  },
}));

const review: Review = {
  content: 'foo',
  courseId: 'COMP202',
  difficulty: 2,
  instructors: ['bar'],
  likes: 0,
  rating: 5,
  timestamp: '1700000000000',
  userId: 'user-1',
};

describe('Profile page', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();

    vi.mocked(api.getReviews).mockResolvedValue({ reviews: [] });
    vi.mocked(api.getLikedReviews).mockResolvedValue({ reviews: [] });
    vi.mocked(api.getSubscriptions).mockResolvedValue([]);
  });

  it('renders a link to the review and counts likes', async () => {
    vi.mocked(api.getReviews).mockResolvedValue({ reviews: [review] });
    vi.mocked(api.getLikedReviews).mockResolvedValue({ reviews: [review] });

    renderProfile();

    expect(
      await screen.findByRole('link', {
        name: 'Open COMP202 and scroll to this review',
      })
    ).toHaveAttribute('href', '/course/comp-202?review=user-1');

    expect(screen.getByRole('tab', { name: 'Likes 1' })).toBeInTheDocument();
  });

  it('keeps the other tabs available while loading', async () => {
    vi.mocked(api.getReviews).mockReturnValue(new Promise(() => {}));

    renderProfile();

    expect(screen.getByRole('status')).toBeInTheDocument();

    await userEvent.click(await screen.findByRole('tab', { name: 'Likes 0' }));

    expect(
      await screen.findByText('No liked reviews yet.')
    ).toBeInTheDocument();
    expect(localStorage.getItem('selectedTabIndex')).toBe('1');
  });

  it('retries only the failed query', async () => {
    vi.mocked(api.getReviews).mockRejectedValueOnce(new Error('foo'));

    renderProfile();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to fetch your reviews'
    );

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('No reviews yet.')).toBeInTheDocument();

    expect(api.getLikedReviews).toHaveBeenCalledTimes(1);
    expect(api.getSubscriptions).toHaveBeenCalledTimes(1);
  });

  it('restores the selected tab', async () => {
    localStorage.setItem('selectedTabIndex', '2');

    renderProfile();

    expect(
      await screen.findByText('No subscriptions yet.')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('tab', { name: 'Subscriptions 0', selected: true })
    ).toBeInTheDocument();
  });
});
