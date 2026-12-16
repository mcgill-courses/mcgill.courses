import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { api } from '../lib/api';
import type { Notification } from '../lib/types';
import { NotificationDropdown } from './notification-dropdown';

const notification = (userId: string): Notification => ({
  review: {
    courseId: 'COMP202',
    userId,
    timestamp: '1700000000000',
    content: userId,
    difficulty: 3,
    instructors: ['baz'],
    likes: 0,
    rating: 4,
  },
  seen: false,
  userId: 'qux',
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );

  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(
        private callback: (entries: { isIntersecting: boolean }[]) => void
      ) {}

      observe(element: Element) {
        if (element.textContent?.includes('foo'))
          this.callback([{ isIntersecting: true }]);
      }

      disconnect() {}
    }
  );
});

const openDropdown = async () => {
  const user = userEvent.setup();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <NotificationDropdown userId='qux' />
      </MemoryRouter>
    </QueryClientProvider>
  );

  await user.click(screen.getByRole('button', { name: 'Notifications' }));

  return { client, user };
};

it('retries a failed notification query', async () => {
  vi.spyOn(api, 'getNotifications')
    .mockRejectedValueOnce(new Error('foo'))
    .mockResolvedValueOnce([]);

  const { user } = await openDropdown();

  await user.click(
    await screen.findByText('Failed to get notifications. Try again')
  );

  expect(
    await screen.findByText(
      'All caught up! Subscribe to courses to get notified when a user leaves a review.'
    )
  ).toBeInTheDocument();
});

it('marks only the visible review as read and deletes it independently', async () => {
  const foo = notification('foo');
  const bar = notification('bar');

  vi.spyOn(api, 'getNotifications')
    .mockResolvedValueOnce([foo, bar])
    .mockImplementation(() => new Promise(() => {}));

  const read = vi
    .spyOn(api, 'updateNotification')
    .mockResolvedValue(new Response());
  const remove = vi
    .spyOn(api, 'deleteNotification')
    .mockResolvedValue(new Response());

  const { client, user } = await openDropdown();

  await waitFor(() =>
    expect(client.getQueryData(['notifications', 'qux'])).toEqual([
      { ...foo, seen: true },
      bar,
    ])
  );

  expect(read.mock.calls).toEqual([['COMP202', 'foo', true]]);
  expect(
    screen.getAllByRole('link', {
      name: 'Open COMP202 and scroll to this review',
    })[0]
  ).toHaveAttribute('href', '/course/comp-202?review=foo');

  await user.click(
    screen.getAllByRole('button', {
      name: 'Delete notification for COMP202',
    })[0]
  );

  await waitFor(() =>
    expect(client.getQueryData(['notifications', 'qux'])).toEqual([bar])
  );

  expect(remove.mock.calls).toEqual([['COMP202', 'foo']]);
});
