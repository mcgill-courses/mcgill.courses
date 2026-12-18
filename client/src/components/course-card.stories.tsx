import type { Meta, StoryObj } from '@storybook/react-vite';

import type { Course } from '../lib/types';
import { getCurrentTerms } from '../lib/utils';
import { CourseCard } from './course-card';

const [fall, winter] = getCurrentTerms();

const course = {
  _id: 'COMP202',
  title: 'Foundations of Programming',
  credits: '3',
  subject: 'COMP',
  code: '202',
  url: '',
  department: 'foo',
  faculty: 'bar',
  terms: [fall, winter],
  description: 'foo bar baz. Prerequisite: <a href="/foo">MATH 140</a>.',
  instructors: [
    { name: 'Foo Bar', term: fall },
    { name: 'Baz Qux', term: winter },
    { name: 'Quux Corge', term: winter },
  ],
  prerequisites: [],
  corequisites: [],
  leadingTo: [],
  avgRating: 0,
  avgDifficulty: 0,
  reviewCount: 0,
} satisfies Course;

const meta = {
  component: CourseCard,
  args: {
    course,
    className: '',
  },
} satisfies Meta<typeof CourseCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;

export const WithQuery = { args: { query: 'foo' } } satisfies Story;

export const NotOffered = {
  args: { course: { ...course, terms: [], instructors: [] } },
} satisfies Story;
