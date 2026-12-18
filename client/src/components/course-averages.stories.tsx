import type { Meta, StoryObj } from '@storybook/react-vite';

import { type Course, type CourseAverage, Grade } from '../lib/types';
import { CourseAverages } from './course-averages';

const average = (term: string, grade: Grade) =>
  ({ courseId: 'COMP202', term, average: grade }) satisfies CourseAverage;

const course = {
  _id: 'COMP202',
  title: 'Foundations of Programming',
  credits: '3',
  subject: 'COMP',
  code: '202',
  url: '',
  department: 'foo',
  faculty: 'bar',
  terms: [],
  description: 'foo',
  instructors: [
    { name: 'Foo Bar', term: 'Fall 2024' },
    { name: 'Baz Qux', term: 'Fall 2024' },
    { name: 'Quux Corge', term: 'Winter 2024' },
  ],
  prerequisites: [],
  corequisites: [],
  leadingTo: [],
  avgRating: 0,
  avgDifficulty: 0,
  reviewCount: 0,
} satisfies Course;

const meta = {
  component: CourseAverages,
  args: {
    course,
    averages: [
      average('Fall 2024', Grade.BPlus),
      average('Winter 2024', Grade.AMinus),
      average('Fall 2023', Grade.B),
    ],
  },
} satisfies Meta<typeof CourseAverages>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;

export const Many = {
  args: {
    averages: [
      average('Fall 2024', Grade.BPlus),
      average('Winter 2024', Grade.AMinus),
      average('Fall 2023', Grade.B),
      average('Winter 2023', Grade.BPlus),
      average('Fall 2022', Grade.A),
      average('Winter 2022', Grade.BMinus),
      average('Fall 2021', Grade.B),
      average('Winter 2021', Grade.AMinus),
    ],
  },
} satisfies Story;
