import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { QueryError } from './query-error';

it('offers a retry when a query fails', async () => {
  const retry = vi.fn();

  render(<QueryError message='foo' retry={retry} />);
  expect(screen.getByRole('alert')).toHaveTextContent('foo');

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(retry).toHaveBeenCalledOnce();
});
