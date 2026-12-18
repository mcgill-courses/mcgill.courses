import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { ResetButton } from './reset-button';

const meta = {
  component: ResetButton,
  args: {
    size: 20,
    onClear: fn(),
  },
} satisfies Meta<typeof ResetButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;

export const Large = {
  args: { size: 32, className: 'size-12' },
} satisfies Story;
