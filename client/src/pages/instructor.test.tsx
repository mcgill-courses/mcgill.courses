import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PropsWithChildren } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, it, vi } from 'vitest';

import { getCurrentTerm, getCurrentTerms } from '../lib/utils';
import { AuthContext } from '../providers/auth-provider';
import QueryProvider from '../providers/query-provider';
import { Instructor } from './instructor';

vi.mock('../components/layout', () => ({
  Layout: ({ children }: PropsWithChildren) => children,
}));

const renderInstructor = () => {
  const router = createMemoryRouter(
    [{ path: '/instructor/:name', element: <Instructor /> }],
    { initialEntries: ['/instructor/foo'] }
  );

  render(
    <HelmetProvider>
      <QueryProvider>
        <AuthContext.Provider value={{ id: 'foo', mail: 'foo@example.com' }}>
          <RouterProvider router={router} />
        </AuthContext.Provider>
      </QueryProvider>
    </HelmetProvider>
  );

  return router;
};

afterEach(() => {
  vi.restoreAllMocks();
});

it('links to every review by the same user across courses', async () => {
  const reviews = ['COMP202', 'COMP303'].map((courseId) => ({
    content: 'bar',
    courseId,
    difficulty: 3,
    instructors: ['foo'],
    likes: 0,
    rating: 4,
    timestamp: '1700000000000',
    userId: 'foo',
  }));

  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    Response.json({ instructor: { name: 'foo' }, reviews, courses: [] })
  );

  renderInstructor();

  expect(await screen.findByText('2 reviews')).toBeInTheDocument();
  expect(
    screen
      .getAllByRole('link', { name: /scroll to this review/ })
      .map((link) => link.getAttribute('href'))
  ).toEqual(['/course/comp-202?review=foo', '/course/comp-303?review=foo']);
});

it('switches course term tabs and clears the previous instructor when navigating', async () => {
  const currentTerm = getCurrentTerm();
  const otherTerm = getCurrentTerms().find((term) => term !== currentTerm)!;

  const courses = [currentTerm, otherTerm].map((term, index) => ({
    _id: ['COMP202', 'COMP303'][index],
    instructors: [{ name: 'foo', term }],
  }));

  const next = Promise.withResolvers<Response>();

  vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(
      Response.json({ instructor: { name: 'foo' }, reviews: [], courses })
    )
    .mockReturnValueOnce(next.promise);

  const router = renderInstructor();

  expect(await screen.findByText('COMP202')).toBeInTheDocument();
  expect(screen.queryByText('COMP303')).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole('tab', { name: `${otherTerm} 1` }));

  expect(await screen.findByText('COMP303')).toBeInTheDocument();
  expect(screen.queryByText('COMP202')).not.toBeInTheDocument();

  await act(() => router.navigate('/instructor/bar'));

  expect(screen.queryByText('COMP303')).not.toBeInTheDocument();

  next.resolve(Response.json({ instructor: null, courses: [], reviews: [] }));

  expect(
    await screen.findByRole('heading', { name: '404' })
  ).toBeInTheDocument();
});

it('allows retrying failed instructor requests', async () => {
  vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(
      Response.json({ instructor: { name: 'foo' }, reviews: [], courses: [] })
    );

  renderInstructor();

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Failed to fetch instructor'
  );

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(
    await screen.findByRole('heading', { name: 'foo' })
  ).toBeInTheDocument();
});
