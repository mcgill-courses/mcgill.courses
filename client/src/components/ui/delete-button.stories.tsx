import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { DeleteButton } from './delete-button';

const meta = {
  component: DeleteButton,
  args: {
    title: 'Delete foo',
    text: 'bar',
    size: 20,
    onConfirm: fn(),
  },
} satisfies Meta<typeof DeleteButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;

export const Large = { args: { size: 32 } } satisfies Story;
