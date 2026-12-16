import type { Course, Review } from '../lib/types';
import { uniq } from '../lib/utils';
import { Autocomplete } from './ui/autocomplete';
import { ResetButton } from './ui/reset-button';

const sortTypes = [
  'Most Recent',
  'Least Recent',
  'Highest Rating',
  'Lowest Rating',
  'Hardest',
  'Easiest',
  'Most Liked',
  'Most Disliked',
] as const;

type ReviewFilters = {
  sortBy: (typeof sortTypes)[number];
  selectedInstructor: string;
};

export const defaultReviewFilters: ReviewFilters = {
  sortBy: 'Most Recent',
  selectedInstructor: '',
};

export const filterReviews = (
  reviews: Review[],
  { sortBy, selectedInstructor }: ReviewFilters
) =>
  reviews
    .filter(
      (review) =>
        !selectedInstructor ||
        review.instructors.some(
          (name) => name.toLowerCase() === selectedInstructor.toLowerCase()
        )
    )
    .sort((a, b) => {
      switch (sortBy) {
        case 'Most Recent':
          return parseInt(b.timestamp, 10) - parseInt(a.timestamp, 10);
        case 'Least Recent':
          return parseInt(a.timestamp, 10) - parseInt(b.timestamp, 10);
        case 'Highest Rating':
          return b.rating - a.rating;
        case 'Lowest Rating':
          return a.rating - b.rating;
        case 'Hardest':
          return b.difficulty - a.difficulty;
        case 'Easiest':
          return a.difficulty - b.difficulty;
        case 'Most Liked':
          return b.likes - a.likes;
        case 'Most Disliked':
          return a.likes - b.likes;
      }
    });

type ReviewFilterProps = {
  course: Course;
  filters: ReviewFilters;
  onChange: (filters: ReviewFilters) => void;
};

export const ReviewFilter = ({
  course,
  filters,
  onChange,
}: ReviewFilterProps) => {
  const uniqueInstructors = uniq(course.instructors.map((ins) => ins.name));

  return (
    <div className='rounded-lg dark:bg-neutral-900 dark:text-gray-200'>
      <div className='xs:mt-0 xs:flex xs:items-center relative mt-6'>
        <div className='p-1'>
          <div className='flex max-w-sm gap-x-2'>
            <div className='xs:max-w-56 w-2/5'>
              <h2 className='mb-2 text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400'>
                Sort By
              </h2>
              <div className='relative z-10'>
                <Autocomplete
                  options={sortTypes}
                  value={filters.sortBy}
                  setValue={(sortBy) => onChange({ ...filters, sortBy })}
                />
              </div>
            </div>
            <div className='xs:w-auto w-3/5'>
              <h2 className='mb-2 text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400'>
                Instructor
              </h2>
              <div className='relative z-10'>
                <Autocomplete
                  options={uniqueInstructors}
                  value={filters.selectedInstructor}
                  setValue={(selectedInstructor) =>
                    onChange({ ...filters, selectedInstructor })
                  }
                />
              </div>
            </div>
          </div>
        </div>
        <ResetButton
          className='xs:static xs:mt-6 absolute -top-2 right-2'
          onClear={() => onChange(defaultReviewFilters)}
        />
      </div>
    </div>
  );
};
