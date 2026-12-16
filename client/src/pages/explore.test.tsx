import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PropsWithChildren } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

import QueryProvider from '../providers/query-provider';
import { Explore } from './explore';

vi.mock('../components/layout', () => ({
  Layout: ({ children }: PropsWithChildren) => children,
}));

const renderExplore = () =>
  render(
    <MemoryRouter>
      <HelmetProvider>
        <QueryProvider>
          <Explore />
        </QueryProvider>
      </HelmetProvider>
    </MemoryRouter>
  );

const page = (offset: number, count: number) =>
  Response.json({
    courses: Array.from({ length: count }, (_, index) => ({
      _id: `FOOO${100 + offset + index}`,
      title: 'foo',
      description: 'bar',
      terms: [],
      instructors: [],
    })),
  });

afterEach(() => vi.unstubAllGlobals());

it('keeps the first page when retrying the next page and stops on a short page', async () => {
  const user = userEvent.setup();

  const fetch = vi
    .fn()
    .mockResolvedValueOnce(page(0, 20))
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(page(20, 1));

  vi.stubGlobal('fetch', fetch);

  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(
        private notify: (entries: { isIntersecting: boolean }[]) => void
      ) {}

      observe() {
        this.notify([{ isIntersecting: true }]);
      }

      disconnect() {}
    }
  );

  renderExplore();

  await screen.findByRole('alert');

  expect(screen.getAllByRole('link')).toHaveLength(20);

  await user.click(screen.getByRole('button', { name: 'Try again' }));

  await screen.findByText('No more courses to show');

  expect(screen.getAllByRole('link')).toHaveLength(21);

  expect(
    fetch.mock.calls.map(([url]) => {
      const params = new URL(url, window.location.href).searchParams;

      return [params.get('offset'), params.get('with_course_count')];
    })
  ).toEqual([
    ['0', 'true'],
    ['20', 'false'],
    ['20', 'false'],
  ]);
});

it('cancels the previous search and displays an empty result', async () => {
  const user = userEvent.setup();

  const fetch = vi
    .fn()
    .mockReturnValueOnce(new Promise(() => {}))
    .mockResolvedValueOnce(page(0, 0));

  vi.stubGlobal('fetch', fetch);

  renderExplore();

  await user.type(screen.getByRole('textbox'), 'foo');

  await screen.findByText('No courses match your search');

  expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
  expect(screen.getByRole('textbox')).toHaveFocus();
});
