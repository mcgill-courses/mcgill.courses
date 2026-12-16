import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

import {
  readStoredSchedule,
  writeStoredSchedule,
} from '../lib/schedule-builder-storage';
import { getCurrentTerms } from '../lib/utils';
import { ScheduleBuilder } from './schedule-builder';

vi.mock('../components/layout', () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

it('keeps the saved schedule and retries only the failed course', async () => {
  const terms = getCurrentTerms();
  const selectedTerm = terms[0];

  const schedule = {
    selectedTerm,
    schedulesByTerm: {
      [selectedTerm]: {
        allowConflicts: true,
        pinnedOptions: { FOOO100: 'foo' },
        selectedCourseIds: ['FOOO100', 'BARR200'],
        selectedResultId: 'bar',
      },
    },
  };

  writeStoredSchedule(schedule);

  const course = (_id: string) =>
    Response.json({ course: { _id, title: 'foo' } });

  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(course('FOOO100'))
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(course('BARR200'));

  vi.stubGlobal('fetch', fetch);

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const user = userEvent.setup();

  render(
    <QueryClientProvider client={client}>
      <HelmetProvider>
        <MemoryRouter>
          <ScheduleBuilder />
        </MemoryRouter>
      </HelmetProvider>
    </QueryClientProvider>
  );

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not load BARR200.'
  );
  expect(readStoredSchedule(terms)).toEqual(schedule);

  await user.click(screen.getByRole('button', { name: 'Try again' }));

  expect(
    await screen.findByRole('link', { name: /BARR 200/ })
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /FOOO 100/ })).toBeInTheDocument();
  expect(
    screen.getByRole('checkbox', { name: 'Allow time conflicts' })
  ).toBeChecked();

  expect(fetch.mock.calls.map(([url]) => url)).toEqual([
    '/api/courses/FOOO100?with_averages=false&with_reviews=false',
    '/api/courses/BARR200?with_averages=false&with_reviews=false',
    '/api/courses/BARR200?with_averages=false&with_reviews=false',
  ]);
});
