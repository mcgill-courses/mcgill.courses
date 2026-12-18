import type { Meta, StoryObj } from '@storybook/react-vite';

import { Skeleton } from './skeleton';

const meta = {
  component: Skeleton,
  args: {
    width: 240,
    height: 24,
    className: 'mb-2 rounded-md',
    count: 1,
  },
} satisfies Meta<typeof Skeleton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;

export const Multiple = { args: { count: 3 } } satisfies Story;
