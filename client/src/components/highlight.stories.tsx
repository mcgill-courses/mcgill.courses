import type { Meta, StoryObj } from '@storybook/react-vite';

import { Highlight } from './highlight';

const meta = {
  component: Highlight,
  args: {
    text: 'foo bar baz',
    query: 'bar',
    className: 'dark:text-gray-200',
  },
} satisfies Meta<typeof Highlight>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;

export const NoQuery = { args: { query: undefined } } satisfies Story;
