import { QueryClient } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';

import { api } from './api';
import {
  courseInteractionsQuery,
  courseQuery,
  scheduleCourseQuery,
} from './queries';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('separates course details from schedule data and handles missing courses', async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(Response.json(null, { status: 404 }))
    .mockResolvedValueOnce(Response.json({ course: { _id: 'foo' } }));
  vi.stubGlobal('fetch', fetch);
  const client = new QueryClient();

  expect(await client.fetchQuery(courseQuery('foo'))).toBeNull();
  expect(await client.fetchQuery(scheduleCourseQuery('foo'))).toEqual({
    course: { _id: 'foo' },
  });
  expect(client.getQueryData(courseQuery('foo').queryKey)).toBeNull();
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([
    '/api/courses/foo?with_averages=true&with_reviews=true',
    '/api/courses/foo?with_averages=false&with_reviews=false',
  ]);
});

it('cancels in-flight requests for course interactions', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>(() => new Promise(() => {}));
  vi.stubGlobal('fetch', fetch);
  const client = new QueryClient();
  const query = courseInteractionsQuery('foo', 'bar');
  const pending = client.prefetchQuery(query);

  await client.cancelQueries({ queryKey: query.queryKey });
  await pending;

  expect(fetch.mock.calls[0][1]?.signal?.aborted).toBe(true);
});

it('encodes filters and rejects unsuccessful writes', async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(Response.json({ courses: [] }))
    .mockResolvedValueOnce(new Response(null, { status: 500 }));
  vi.stubGlobal('fetch', fetch);
  await api.getCourses(20, 0, true, { query: 'foo+ & bar' });
  expect(fetch.mock.calls[0][0]).toBe(
    '/api/courses?limit=20&offset=0&query=foo%2B+%26+bar&with_course_count=true'
  );
  await expect(api.addSubscription('foo')).rejects.toThrow(
    'request to /subscriptions failed with status 500'
  );
});
