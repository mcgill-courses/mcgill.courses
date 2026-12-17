import { render, screen } from '@testing-library/react';

import type { Course } from '../lib/types';
import { CourseSchedule } from './course-schedule';

const course: Course = {
  _id: 'FOO100',
  title: 'foo',
  credits: '3',
  subject: 'FOO',
  code: '100',
  url: '',
  department: 'foo',
  faculty: 'foo',
  terms: ['Fall 2026'],
  description: 'foo',
  instructors: [],
  prerequisites: [],
  corequisites: [],
  leadingTo: [],
  restrictions: '',
  avgRating: 0,
  avgDifficulty: 0,
  reviewCount: 0,
};

it('renders as the schedule changes', () => {
  const scheduled = {
    ...course,
    schedule: [{ term: 'Fall 2026', blocks: [{ display: 'Lec 001' }] }],
  };

  const { container, rerender } = render(<CourseSchedule course={scheduled} />);

  rerender(<CourseSchedule course={course} />);

  expect(container).toBeEmptyDOMElement();

  rerender(<CourseSchedule course={scheduled} />);

  expect(screen.getByRole('button', { name: 'Fall 2026' })).toBeInTheDocument();
});
