import type { Meta, StoryObj } from '@storybook/react-vite';

import { FilterToggle } from './filter-toggle';

const meta = {
  component: FilterToggle,
  args: {
    children: <div className='dark:text-gray-200'>foo</div>,
  },
} satisfies Meta<typeof FilterToggle>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;
