import type { Meta, StoryObj } from '@storybook/react-vite';

import { Tooltip } from './tooltip';

const meta = {
  component: Tooltip,
  args: {
    text: 'foo',
    children: <button className='dark:text-gray-200'>bar</button>,
  },
  parameters: {
    layout: 'centered',
  },
} satisfies Meta<typeof Tooltip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;
