import { render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, expect, it, vi } from 'vitest';

import { useAuth } from '../hooks/use-auth';
import AuthProvider from './auth-provider';
import QueryProvider from './query-provider';

const Viewer = () => <span>{useAuth()?.id ?? 'guest'}</span>;

const renderViewer = () =>
  render(
    <AuthProvider>
      <Viewer />
    </AuthProvider>,
    { wrapper: QueryProvider }
  );

afterEach(() => {
  vi.restoreAllMocks();
});

it.each([
  [{ id: 'foo', mail: 'foo@example.com' }, 'foo'],
  [null, 'guest'],
] as const)(
  'waits for the session before rendering %s',
  async (user, label) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ user }));

    const { container } = renderViewer();

    expect(container).toBeEmptyDOMElement();

    expect(await screen.findByText(label)).toBeInTheDocument();
  }
);

it('renders as a guest when fetching the user fails', async () => {
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(new Error('foo'));

  vi.spyOn(toast, 'error').mockReturnValue('bar');

  renderViewer();

  expect(await screen.findByText('guest')).toBeInTheDocument();

  expect(fetch).toHaveBeenCalledTimes(1);
  expect(toast.error).toHaveBeenCalledWith('Failed to fetch user');
});
