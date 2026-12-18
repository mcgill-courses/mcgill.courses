import type { Meta, StoryObj } from '@storybook/react-vite';

import { Paragraph } from './paragraph';

const meta = {
  component: Paragraph,
  args: {
    children: 'foo bar baz '.repeat(20),
  },
} satisfies Meta<typeof Paragraph>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;
