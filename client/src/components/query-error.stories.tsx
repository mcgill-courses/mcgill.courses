import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { QueryError } from './query-error';

const meta = {
  component: QueryError,
  args: {
    message: 'foo',
    retry: fn(),
  },
} satisfies Meta<typeof QueryError>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;
