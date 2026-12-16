import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { env } from '../lib/env';
import QueryProvider from '../providers/query-provider';
import { Navbar } from './navbar';

const getNotificationsMock = vi.hoisted(() => vi.fn());
const useAuthMock = vi.hoisted(() => vi.fn());
const sideNavRenderMock = vi.hoisted(() => vi.fn());

vi.mock('../lib/api', () => ({
  api: {
    getNotifications: getNotificationsMock,
  },
}));

vi.mock('../hooks/use-auth', () => ({
  useAuth: useAuthMock,
}));

vi.mock('../lib/search-index', () => ({
  getSearchIndex: () => ({
    courses: [],
    instructors: [],
    coursesIndex: { search: () => [] },
    instructorsIndex: { search: () => [] },
  }),
  updateSearchResults: vi.fn(),
}));

vi.mock('./course-search-bar', () => ({
  CourseSearchBar: ({
    results: _results,
    handleInputChange,
    onResultClick,
  }: {
    results: any;
    handleInputChange: (query: string) => void;
    onResultClick?: () => void;
  }) => (
    <div
      data-testid='course-search'
      data-handleinputchange={!!handleInputChange}
      data-onresultclick={!!onResultClick}
    />
  ),
}));

vi.mock('./dark-mode-toggle', () => ({
  DarkModeToggle: () => <div data-testid='dark-mode-toggle' />,
}));

vi.mock('./logo', () => ({
  Logo: ({ className }: { className?: string }) => (
    <div data-testid='logo' data-class={className} />
  ),
}));

vi.mock('./profile-dropdown', () => ({
  ProfileDropdown: () => <div data-testid='profile-dropdown' />,
}));

vi.mock('./side-nav', () => ({
  SideNav: (props: { open: boolean; onClose: (open: boolean) => void }) => {
    sideNavRenderMock(props);
    return (
      <button
        data-testid='side-nav'
        data-open={props.open}
        onClick={() => props.onClose(false)}
      />
    );
  },
}));

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

describe('Navbar', () => {
  const originalLocation = window.location;
  const originalApiUrl = env.VITE_API_URL;

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
    Object.assign(env, { VITE_API_URL: originalApiUrl });
    useAuthMock.mockReset();
    getNotificationsMock.mockReset();
    sideNavRenderMock.mockReset();
  });

  const renderNavbar = (initialPath: string) =>
    render(
      <MemoryRouter initialEntries={[initialPath]}>
        <QueryProvider>
          <Navbar />
        </QueryProvider>
      </MemoryRouter>
    );

  it('renders login link with arrow toggle for guests', async () => {
    Object.assign(env, { VITE_API_URL: 'https://api.example.com' });
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        href: 'https://mcgill.courses/',
        origin: 'https://mcgill.courses',
      },
    });

    useAuthMock.mockReturnValue(undefined);

    const user = userEvent.setup();

    renderNavbar('/');

    expect(screen.queryByTestId('course-search')).not.toBeInTheDocument();

    const loginLink = screen.getByRole('link', { name: /log in/i });
    expect(loginLink).toHaveAttribute(
      'href',
      'https://api.example.com/api/auth/login?redirect=https://mcgill.courses/'
    );

    const arrow = within(loginLink).getByText('→');
    expect(arrow).toHaveClass('text-gray-900 dark:text-gray-200');

    await user.hover(loginLink);
    expect(arrow).toHaveClass('text-red-600');

    await user.unhover(loginLink);
    expect(arrow).toHaveClass('text-gray-900 dark:text-gray-200');

    expect(getNotificationsMock).not.toHaveBeenCalled();
  });

  it('loads notifications and shows authenticated controls', async () => {
    Object.assign(env, { VITE_API_URL: 'https://api.example.com' });
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        href: 'https://mcgill.courses/explore',
        origin: 'https://mcgill.courses',
      },
    });

    useAuthMock.mockReturnValue({ id: 'user-1' });

    getNotificationsMock.mockResolvedValue([]);

    const user = userEvent.setup();

    renderNavbar('/explore');

    expect(getNotificationsMock).toHaveBeenCalledTimes(1);

    expect(screen.getByTestId('course-search')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Notifications' })
    ).toBeInTheDocument();

    expect(screen.getByTestId('profile-dropdown')).toBeInTheDocument();

    expect(sideNavRenderMock.mock.calls.at(-1)?.[0]?.open).toBe(false);

    await user.click(screen.getByRole('button', { name: /open main menu/i }));

    expect(sideNavRenderMock.mock.calls.at(-1)?.[0]?.open).toBe(true);
  });
});
