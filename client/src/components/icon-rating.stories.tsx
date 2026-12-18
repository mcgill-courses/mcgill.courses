import type { Meta, StoryObj } from '@storybook/react-vite';
import { Flame } from 'lucide-react';

import { BirdIcon } from './bird-icon';
import { IconRating } from './icon-rating';

const meta = {
  component: IconRating,
  args: {
    rating: 3,
  },
  argTypes: {
    rating: { control: { type: 'range', min: 0, max: 5 } },
    icon: { control: false },
  },
} satisfies Meta<typeof IconRating>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Rating = { args: { icon: BirdIcon } } satisfies Story;

export const Difficulty = { args: { icon: Flame } } satisfies Story;
