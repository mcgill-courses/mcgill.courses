import type { Meta, StoryObj } from '@storybook/react-vite';

import { Histogram } from './histogram';

const meta = {
  component: Histogram,
  args: {
    data: [1, 2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5],
    max: 5,
    width: 180,
    height: 80,
    gap: 8,
  },
  parameters: {
    layout: 'centered',
  },
} satisfies Meta<typeof Histogram>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;

export const Empty = { args: { data: [] } } satisfies Story;
