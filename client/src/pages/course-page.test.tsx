import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { vi } from 'vitest';

import * as auth from '../hooks/use-auth';
import { api } from '../lib/api';
import type { GetCourseByIdPayload } from '../lib/types';
import { CoursePage } from './course-page';

vi.mock('../components/layout', () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const payload = (code: string, count = 1): GetCourseByIdPayload => ({
  course: {
    _id: `COMP${code}`,
    title: 'foo',
    description: 'bar',
    subject: 'COMP',
    code,
    credits: '3',
    url: '',
    department: 'foo',
    faculty: 'bar',
    terms: [],
    instructors: [],
    prerequisites: [],
    corequisites: [],
    leadingTo: [],
    schedule: [],
    avgRating: 4,
    avgDifficulty: 3,
    reviewCount: count,
  },
  courseAverages: [],
  reviews: Array.from({ length: count }, (_, i) => ({
    content: `review ${code} ${i}`,
    courseId: `COMP${code}`,
    difficulty: 3,
    instructors: ['foo'],
    likes: 0,
    rating: 4,
    timestamp: String(1700000000000 - i),
    userId: `user-${i}`,
  })),
});

const renderCourse = (path = '/course/comp-202') => {
  const router = createMemoryRouter(
    [{ path: '/course/:id', element: <CoursePage /> }],
    { initialEntries: [path] }
  );

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={client}>
      <HelmetProvider>
        <RouterProvider router={router} />
      </HelmetProvider>
    </QueryClientProvider>
  );

  return router;
};

const mockReviewRetry = (count: number) => {
  vi.spyOn(auth, 'useAuth').mockReturnValue({
    id: 'user-0',
    mail: 'foo@bar.ca',
  });

  const course = vi
    .spyOn(api, 'getCourseById')
    .mockResolvedValue(payload('202', count));

  vi.spyOn(api, 'getSubscription').mockResolvedValue(null);
  vi.spyOn(api, 'getUserInteractionsForCourse').mockResolvedValue({
    course_id: 'COMP202',
    referrer: 'user-0',
    interactions: [],
  });

  const error = vi.spyOn(toast, 'error');
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(new Response())
  );

  return { course, error };
};

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('expands and scrolls to the linked review', async () => {
  vi.spyOn(api, 'getCourseById').mockResolvedValue(payload('202', 9));
  vi.stubGlobal('matchMedia', () => ({ matches: true }));

  const scroll = vi.fn();
  const original = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = scroll;

  try {
    renderCourse('/course/comp-202?review=user-8');

    await waitFor(() =>
      expect(scroll).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      })
    );

    const target = document.getElementById('desktop-review-user-8');

    expect(scroll.mock.contexts).toEqual([target]);
    expect(target).toHaveTextContent('review 202 8');
    expect(
      target?.querySelector('button[aria-label="Copy review link for COMP202"]')
    ).toBeInTheDocument();
  } finally {
    HTMLElement.prototype.scrollIntoView = original;
  }
});

it('filters and sorts cached reviews without refetching the course', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );

  const user = userEvent.setup();
  const data = payload('202', 2);

  data.course.instructors = [{ name: 'Foo', term: 'Fall 2026' }];
  data.course.terms = ['Fall 2026'];
  data.reviews[0] = { ...data.reviews[0], rating: 5, difficulty: 1, likes: -1 };
  data.reviews[1].instructors = ['bar'];

  const getCourse = vi.spyOn(api, 'getCourseById').mockResolvedValue(data);

  renderCourse();

  const [sort, instructor] = await screen.findAllByRole('combobox');

  const check = async (input: HTMLElement, label: string, order: number[]) => {
    await user.clear(input);
    await user.type(input, label);
    await user.click(await screen.findByRole('option', { name: label }));

    const reviews = screen.getAllByText(/^review 202 [01]$/);
    const expected = order.map((index) => `review 202 ${index}`);

    expect(reviews.map((review) => review.textContent)).toEqual([
      ...expected,
      ...expected,
    ]);
  };

  await check(sort, 'Least Recent', [1, 0]);
  await check(sort, 'Most Recent', [0, 1]);
  await check(sort, 'Lowest Rating', [1, 0]);
  await check(sort, 'Highest Rating', [0, 1]);
  await check(sort, 'Hardest', [1, 0]);
  await check(sort, 'Easiest', [0, 1]);
  await check(sort, 'Most Liked', [1, 0]);
  await check(sort, 'Most Disliked', [0, 1]);
  await check(instructor, 'Foo', [0]);

  expect(getCourse).toHaveBeenCalledOnce();
});

it('ignores a late response from the previous course', async () => {
  const first = Promise.withResolvers<GetCourseByIdPayload>();

  vi.spyOn(api, 'getCourseById')
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce(payload('252'));

  const router = renderCourse();
  await act(() => router.navigate('/course/comp-252'));
  await screen.findByRole('heading', { name: 'COMP 252' });

  await act(async () => first.resolve(payload('202')));

  expect(screen.getByText('1 review')).toBeInTheDocument();
  expect(screen.getAllByText('review 252 0')).toHaveLength(2);
  expect(screen.queryByText('review 202 0')).not.toBeInTheDocument();
});

it('retries failed requests and shows missing courses as 404', async () => {
  vi.spyOn(api, 'getCourseById')
    .mockRejectedValueOnce(new Error('foo'))
    .mockResolvedValueOnce(null);

  renderCourse();

  await userEvent.click(
    await screen.findByRole('button', { name: 'Try again' })
  );

  expect(
    await screen.findByRole('heading', { name: '404' })
  ).toBeInTheDocument();
});

it('retains a failed review draft and refreshes the course after retrying', async () => {
  const user = userEvent.setup();
  const { course, error } = mockReviewRetry(0);

  const draft = JSON.stringify({
    content: 'foo',
    rating: 4,
    difficulty: 3,
    instructors: ['Other'],
  });
  localStorage.setItem('COMP202', draft);

  renderCourse();

  await user.click(
    (await screen.findAllByRole('button', { name: 'Leave a review' }))[0]
  );

  const submit = await screen.findByRole('button', { name: 'Submit' });
  await user.click(submit);

  await waitFor(() =>
    expect(error).toHaveBeenCalledWith('Failed to add review')
  );

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(localStorage.getItem('COMP202')).toBe(draft);
  expect(course).toHaveBeenCalledTimes(1);

  await user.click(submit);

  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  );

  expect(localStorage.getItem('COMP202')).toBeNull();
  expect(course).toHaveBeenCalledTimes(2);
});

it('keeps the delete dialog open until the review is removed', async () => {
  const user = userEvent.setup();
  const { course, error } = mockReviewRetry(1);

  renderCourse();

  const [remove] = await screen.findAllByRole('button', {
    name: 'Delete Review',
  });
  await user.click(remove);

  const confirm = await screen.findByRole('button', { name: 'Delete' });
  await user.click(confirm);

  await waitFor(() =>
    expect(error).toHaveBeenCalledWith('Failed to delete review')
  );

  await waitFor(() => expect(confirm).toBeEnabled());

  expect(course).toHaveBeenCalledOnce();

  course.mockResolvedValue(payload('202', 0));
  await user.click(confirm);

  await screen.findAllByRole('button', { name: 'Leave a review' });

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByText('review 202 0')).not.toBeInTheDocument();
});
