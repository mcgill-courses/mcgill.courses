import { QueryClient } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';

import { api } from './api';
import {
  courseInteractionsQuery,
  courseQuery,
  scheduleCourseQuery,
} from './queries';
import { InteractionKind } from './types';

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

it('forwards cancellation and encodes request parameters', async () => {
  const { signal } = new AbortController();
  const fetch = vi.fn(async () => Response.json(null));
  vi.stubGlobal('fetch', fetch);

  await api.getCourseAverages('foo', signal);
  await api.getSubscription('foo/bar', signal);
  await api.getSubscriptions(signal);

  await api.getReviews(
    { instructorName: 'foo & bar', offset: 0, sorted: false },
    signal
  );

  await api.getLikedReviews(signal);
  await api.getInteractions('foo', 'bar', signal);
  await api.getNotifications(signal);
  await api.search('foo+bar', signal);
  await api.getInstructor('foo bar', signal);
  await api.getUser(signal);

  expect(fetch.mock.calls).toEqual(
    [
      '/course-averages?course_id=foo',
      '/subscriptions/foo%2Fbar',
      '/subscriptions',
      '/reviews?instructor_name=foo+%26+bar&offset=0&sorted=false',
      '/reviews/liked',
      '/interactions?course_id=foo&user_id=bar',
      '/notifications',
      '/search?query=foo%2Bbar',
      '/instructors/foo%20bar',
      '/user',
    ].map((path) => ['/api' + path, { signal }])
  );
});

it('sends the target user and course with each mutation', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response());
  vi.stubGlobal('fetch', fetch);

  await api.removeSubscription('foo');

  await api.addInteraction(InteractionKind.Like, 'foo', 'bar');
  await api.removeInteraction('foo', 'bar');

  await api.updateNotification('foo', 'bar', true);
  await api.deleteNotification('foo', 'bar');

  const target = { course_id: 'foo', user_id: 'bar' };

  expect(
    fetch.mock.calls.map(([url, init]) => [
      url,
      init?.method,
      JSON.parse(String(init?.body)),
    ])
  ).toEqual([
    ['/api/subscriptions', 'DELETE', { course_id: 'foo' }],
    ['/api/interactions', 'POST', { ...target, kind: 'like' }],
    ['/api/interactions', 'DELETE', target],
    [
      '/api/notifications',
      'PUT',
      { course_id: 'foo', creator_id: 'bar', seen: true },
    ],
    ['/api/notifications', 'DELETE', target],
  ]);
});
