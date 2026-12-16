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

const renderSchedule = (entry = '/') => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={client}>
      <HelmetProvider>
        <MemoryRouter initialEntries={[entry]}>
          <ScheduleBuilder />
        </MemoryRouter>
      </HelmetProvider>
    </QueryClientProvider>
  );

  return userEvent.setup();
};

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

  const user = renderSchedule();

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

it('keeps the loaded course when removing a missing course from a shared schedule', async () => {
  const terms = getCurrentTerms();
  const term = terms[0];

  const block = {
    display: 'Lec 001',
    timeblocks: [{ day: '2', t1: '540', t2: '600' }],
  };

  const course = {
    _id: 'FOOO100',
    title: 'foo',
    schedule: [{ term, blocks: [block] }],
  };

  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(Response.json({ course }))
    .mockResolvedValueOnce(new Response(null, { status: 404 }));

  vi.stubGlobal('fetch', fetch);

  const user = renderSchedule(
    '/?course=fooo100&course=FOOO100&course=barr200&pin=barr200:bar'
  );

  await user.click(
    await screen.findByRole('button', { name: 'Remove BARR200' })
  );
  await user.click(
    screen.getByRole('button', { name: 'Pin FOOO 100 Lec 001' })
  );
  await user.click(
    screen.getByRole('button', { name: 'Unpin FOOO 100 Lec 001' })
  );

  const schedule = readStoredSchedule(terms)?.schedulesByTerm[term];

  expect(schedule?.selectedCourseIds).toEqual(['FOOO100']);
  expect(schedule?.pinnedOptions).toEqual({});
  expect(fetch).toHaveBeenCalledTimes(2);
});
