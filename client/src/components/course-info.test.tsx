import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { vi } from 'vitest';

import { api } from '../lib/api';
import type { Review, User } from '../lib/types';
import type { Course } from '../lib/types';
import { AuthContext } from '../providers/auth-provider';
import { CourseInfo } from './course-info';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('../lib/api', () => ({
  api: {
    getSubscription: vi.fn(),
    addSubscription: vi.fn(),
    removeSubscription: vi.fn(),
  },
}));

const baseCourse: Course = {
  _id: 'COMP202',
  title: 'Software Design',
  credits: '3',
  subject: 'COMP',
  code: '202',
  url: 'https://example.com',
  department: 'Computer Science',
  faculty: 'Science',
  terms: ['Fall'],
  description: 'Introductory course.',
  instructors: [],
  prerequisites: [],
  corequisites: [],
  logicalPrerequisites: undefined,
  logicalCorequisites: undefined,
  leadingTo: [],
  restrictions: '',
  schedule: [],
  avgRating: 0,
  avgDifficulty: 0,
  reviewCount: 0,
};

const defaultReviews: Review[] = [
  {
    content: 'Great course!',
    courseId: baseCourse._id,
    difficulty: 3,
    instructors: [],
    likes: 0,
    rating: 4,
    timestamp: '2024-01-01T00:00:00Z',
    userId: 'reviewer',
  },
];

const defaultUser: User = {
  id: 'user-1',
  mail: 'user@example.com',
};

const getSubscriptionMock = vi.mocked(api.getSubscription);

type RenderOptions = {
  user?: User | undefined;
  reviews?: Review[];
  course?: Course;
};

const renderCourseInfo = (options: RenderOptions = {}) => {
  const { reviews = defaultReviews, course = baseCourse } = options;
  const user = Object.prototype.hasOwnProperty.call(options, 'user')
    ? options.user
    : defaultUser;

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={user}>{children}</AuthContext.Provider>
    </QueryClientProvider>
  );

  return {
    queryClient,
    ...render(<CourseInfo course={course} reviews={reviews} />, { wrapper }),
  };
};

describe('CourseInfo', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('subscribes and invalidates the profile list', async () => {
    getSubscriptionMock.mockResolvedValue(null);

    const { queryClient } = renderCourseInfo();
    const key = ['subscriptions', defaultUser.id];
    queryClient.setQueryData(key, []);

    const subscribe = screen.getByRole('button', {
      name: 'Subscribe to COMP 202',
    });

    await waitFor(() => expect(subscribe).toBeEnabled());

    await userEvent.click(subscribe);

    expect(
      await screen.findByRole('button', { name: 'Unsubscribe from COMP 202' })
    ).toBeInTheDocument();

    expect(api.addSubscription).toHaveBeenCalledWith(baseCourse._id);
    expect(queryClient.getQueryData(key)).toEqual([
      { courseId: baseCourse._id, userId: defaultUser.id },
    ]);
    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
    expect(screen.getByText('1 review')).toBeInTheDocument();
  });

  it('unsubscribes and invalidates notifications', async () => {
    getSubscriptionMock.mockResolvedValue({
      courseId: baseCourse._id,
      userId: defaultUser.id,
    });

    const { queryClient } = renderCourseInfo();
    const key = ['notifications', defaultUser.id];
    queryClient.setQueryData(key, []);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Unsubscribe from COMP 202' })
    );

    expect(
      await screen.findByRole('button', { name: 'Subscribe to COMP 202' })
    ).toBeInTheDocument();

    expect(api.removeSubscription).toHaveBeenCalledWith(baseCourse._id);
    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
  });

  it('leaves the subscription intact when the mutation fails', async () => {
    getSubscriptionMock.mockResolvedValue({
      courseId: baseCourse._id,
      userId: defaultUser.id,
    });
    vi.mocked(api.removeSubscription).mockRejectedValue(new Error('foo'));

    renderCourseInfo();

    const unsubscribe = await screen.findByRole('button', {
      name: 'Unsubscribe from COMP 202',
    });

    await userEvent.click(unsubscribe);

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Failed to unsubscribe from course COMP 202'
      )
    );

    expect(unsubscribe).toBeEnabled();
  });

  it('does not fetch subscription when no user is authenticated', async () => {
    renderCourseInfo({ user: undefined });

    await waitFor(() => expect(getSubscriptionMock).not.toHaveBeenCalled());
  });

  it('pluralizes review count', async () => {
    getSubscriptionMock.mockResolvedValue(null);

    renderCourseInfo({
      reviews: [
        ...defaultReviews,
        {
          ...defaultReviews[0],
          userId: 'reviewer-2',
          timestamp: '2024-01-02T00:00:00Z',
        },
      ],
    });

    await waitFor(() => expect(getSubscriptionMock).toHaveBeenCalled());
    expect(screen.getByText('2 reviews')).toBeInTheDocument();
  });
});
