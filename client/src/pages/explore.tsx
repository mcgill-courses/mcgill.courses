import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useInfiniteScroll } from 'react-infinite-scroll-component';

import { CourseCard } from '../components/course-card';
import { ExploreFilter, SortByType } from '../components/explore-filter';
import { JumpToTopButton } from '../components/jump-to-top-button';
import { Layout } from '../components/layout';
import { QueryError } from '../components/query-error';
import { SearchBar } from '../components/search-bar';
import { FilterToggle } from '../components/ui/filter-toggle';
import { Skeleton } from '../components/ui/skeleton';
import { Spinner } from '../components/ui/spinner';
import { useDebouncedValue } from '../hooks/use-debounced-value';
import { useExploreFilterState } from '../hooks/use-explore-filter-state';
import { api } from '../lib/api';
import type { CourseFilter } from '../lib/types';
import { CourseSortType } from '../lib/types';
import { getCurrentTerms } from '../lib/utils';

const COURSE_LIMIT = 20;

const sortFields = {
  '': {},
  'Highest Rating': { sortReverse: true, sortType: CourseSortType.Rating },
  'Lowest Rating': { sortReverse: false, sortType: CourseSortType.Rating },
  Hardest: { sortReverse: true, sortType: CourseSortType.Difficulty },
  Easiest: { sortReverse: false, sortType: CourseSortType.Difficulty },
  'Most Reviews': { sortReverse: true, sortType: CourseSortType.ReviewCount },
  'Least Reviews': { sortReverse: false, sortType: CourseSortType.ReviewCount },
} satisfies Record<SortByType, CourseFilter>;

const orUndefined = (values: string[]) => (values.length ? values : undefined);

export const Explore = () => {
  const [query, setQuery] = useState('');
  const [searchSelected, setSearchSelected] = useState(false);

  const debouncedQuery = useDebouncedValue(query, 250);

  const { selectedSubjects, selectedLevels, selectedTerms, sortBy } =
    useExploreFilterState();

  const filters: CourseFilter = {
    ...sortFields[sortBy],
    levels: orUndefined(selectedLevels.map((level) => level.charAt(0))),
    query: debouncedQuery || undefined,
    subjects: orUndefined(selectedSubjects),
    terms: orUndefined(
      getCurrentTerms().filter((term) =>
        selectedTerms.includes(term.split(' ')[0])
      )
    ),
  };

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchNextPageError,
    isFetching,
    isFetchingNextPage,
    refetch,
    status,
  } = useInfiniteQuery({
    queryKey: ['courses', filters],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api.getCourses(COURSE_LIMIT, pageParam, pageParam === 0, filters, signal),
    getNextPageParam: (page, _, offset) =>
      page.courses.length === COURSE_LIMIT ? offset + COURSE_LIMIT : undefined,
    retry: false,
  });

  const courses = data?.pages.flatMap((page) => page.courses) ?? [];
  const courseCount = data?.pages[0].courseCount;

  const { sentinelRef } = useInfiniteScroll({
    dataLength: courses.length,
    hasMore: hasNextPage && !isFetching && status === 'success',
    next: fetchNextPage,
  });

  return (
    <Layout>
      <Helmet>
        <title>Explore - mcgill.courses</title>
        <meta
          name='description'
          content='Check out information and reviews about all courses offered by McGill University.'
        />

        <meta property='og:type' content='website' />
        <meta property='og:url' content={`https://mcgill.courses/explore`} />
        <meta property='og:title' content={`Explore - mcgill.courses`} />
        <meta
          property='og:description'
          content='Check out information and reviews about all courses offered by McGill University.'
        />

        <meta
          property='twitter:url'
          content={`https://mcgill.courses/explore`}
        />
        <meta property='twitter:title' content={`Explore - mcgill.courses`} />
        <meta
          property='twitter:description'
          content='Check out information and reviews about all courses offered by McGill University.'
        />
      </Helmet>

      <div className='flex flex-col items-center py-8'>
        <div className='mb-16'>
          <h1 className='text-center text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl dark:text-gray-200'>
            Explore all courses
          </h1>
          <p className='mt-2 text-center text-sm text-gray-600 md:text-base dark:text-gray-400'>
            Check out information and reviews about all{' '}
            {courseCount?.toLocaleString('en-us')} courses offered by McGill
            University.
          </p>
        </div>
        <div className='relative flex w-full max-w-xl flex-col lg:max-w-6xl lg:flex-row lg:justify-center'>
          <div className='lg:hidden'>
            <FilterToggle>
              <ExploreFilter variant='mobile' />
            </FilterToggle>
          </div>
          <div className='lg:flex-1'>
            <div className='ml-auto flex w-full max-w-xl flex-col'>
              <SearchBar
                handleInputChange={setQuery}
                iconStyle='mt-2 lg:mt-0'
                inputStyle='block rounded-lg w-full bg-slate-200 p-3 pr-5 pl-10 text-sm text-black outline-none dark:border-neutral-50 dark:bg-neutral-800 dark:text-gray-200 dark:placeholder:text-neutral-500'
                outerInputStyle='my-2 mt-4 lg:mt-2'
                placeholder='Search by course, subject, or professor'
                searchSelected={searchSelected}
                setSearchSelected={setSearchSelected}
              />

              {status === 'pending' && (
                <div className='mx-2'>
                  <Skeleton
                    className='mb-2 rounded-lg first:mt-2'
                    count={10}
                    height={256}
                  />
                </div>
              )}

              {courses.map((course) => (
                <CourseCard
                  className='my-1.5'
                  course={course}
                  key={course._id}
                  query={debouncedQuery}
                />
              ))}

              <div
                ref={sentinelRef}
                className='mt-4 text-center text-gray-500 dark:text-gray-400'
              >
                {isFetchingNextPage && <Spinner />}

                {status === 'error' && (
                  <QueryError
                    message='Failed to fetch courses.'
                    retry={() =>
                      isFetchNextPageError ? fetchNextPage() : refetch()
                    }
                  />
                )}

                {status === 'success' && !hasNextPage && (
                  <p>
                    {courses.length === 0
                      ? 'No courses match your search'
                      : 'No more courses to show'}
                  </p>
                )}
              </div>
            </div>
          </div>
          <div className='m-2 mx-4 hidden lg:flex'>
            <ExploreFilter variant='desktop' />
          </div>
        </div>
      </div>
      <JumpToTopButton />
    </Layout>
  );
};
