import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import type { BuilderBlock } from '../lib/schedule-builder';
import { VisualSchedule } from './visual-schedule';

const block = (
  courseId: string,
  display: string,
  days: string[],
  t1: string,
  t2: string
) =>
  ({
    campus: 'foo',
    courseId,
    courseTitle: 'foo',
    crn: display,
    display,
    location: 'bar',
    timeblocks: days.map((day) => ({ day, t1, t2 })),
  }) satisfies BuilderBlock;

const meta = {
  component: VisualSchedule,
  args: {
    blocks: [
      block('COMP202', 'Lec 001', ['2', '4'], '510', '600'),
      block('MATH140', 'Lec 001', ['3', '5'], '600', '690'),
      block('COMP250', 'Lec 001', ['2', '4'], '570', '660'),
      block('COMP202', 'Lab 001', ['6'], '780', '900'),
    ],
  },
} satisfies Meta<typeof VisualSchedule>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;

export const Pinned = {
  args: { pinnedCourseIds: ['COMP202'], onBlockClick: fn() },
} satisfies Story;

export const Empty = { args: { blocks: [] } } satisfies Story;
