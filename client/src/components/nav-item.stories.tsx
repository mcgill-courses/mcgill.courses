import type { Meta, StoryObj } from '@storybook/react-vite';

import { NavItem } from './nav-item';

const meta = {
  component: NavItem,
  args: {
    name: 'Foo',
    href: '/foo',
  },
} satisfies Meta<typeof NavItem>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;
