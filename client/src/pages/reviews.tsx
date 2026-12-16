import { useInfiniteQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { useInfiniteScroll } from 'react-infinite-scroll-component';
import { Link } from 'react-router-dom';

import { CourseReview, ReviewAttachment } from '../components/course-review';
import { JumpToTopButton } from '../components/jump-to-top-button';
import { Layout } from '../components/layout';
import { QueryError } from '../components/query-error';
import { Spinner } from '../components/ui/spinner';
import { api } from '../lib/api';
import { courseIdToUrlParam, spliceCourseCode, timeSince } from '../lib/utils';
import { Loading } from './loading';

const PAGE_SIZE = 20;

export const Reviews = () => {
  const query = useInfiniteQuery({
    queryKey: ['reviews'],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api.getReviews(
        {
          limit: PAGE_SIZE,
          offset: pageParam,
          sorted: true,
          withUserCount: pageParam === 0,
        },
        signal
      ),
    getNextPageParam: (page, _, offset) =>
      page.reviews.length < PAGE_SIZE ? undefined : offset + PAGE_SIZE,
    retry: false,
  });

  const reviews = query.data?.pages.flatMap((page) => page.reviews) ?? [];
  const uniqueUserCount = query.data?.pages[0].uniqueUserCount;

  const { sentinelRef } = useInfiniteScroll({
    dataLength: reviews.length,
    hasMore: query.hasNextPage && !query.isFetching && !query.isError,
    next: query.fetchNextPage,
  });

  if (query.isPending) return <Loading />;

  return (
    <Layout>
      <Helmet>
        <title>Reviews - mcgill.courses</title>
        <meta
          name='description'
          content='Check out the latest reviews from students of McGill University.'
        />

        <meta property='og:type' content='website' />
        <meta property='og:url' content={`https://mcgill.courses/reviews`} />
        <meta property='og:title' content={`Reviews - mcgill.courses`} />
        <meta
          property='og:description'
          content='Check out the latest reviews from students of McGill University.'
        />

        <meta
          property='twitter:url'
          content={`https://mcgill.courses/reviews`}
        />
        <meta property='twitter:title' content={`Reviews - mcgill.courses`} />
        <meta
          property='twitter:description'
          content='Check out the latest reviews from students of McGill University.'
        />
      </Helmet>

      <div className='flex flex-col items-center py-8'>
        <div className='mb-16'>
          <h1 className='text-center text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl dark:text-gray-200'>
            What people are saying
          </h1>
          {uniqueUserCount != null && (
            <p className='mt-2 text-center text-gray-600 dark:text-gray-400'>
              Check out what {uniqueUserCount.toLocaleString('en-us')} verified
              McGill student{uniqueUserCount === 1 ? '' : 's'} on our platform
              {uniqueUserCount === 1 ? ' has' : ' have'} said about courses at
              McGill University.
            </p>
          )}
        </div>

        <div className='flex w-full max-w-xl flex-col lg:max-w-4xl'>
          {reviews.map((review) => (
            <div
              className='mb-6'
              key={`${review.courseId}-${review.userId}-${review.timestamp}`}
            >
              <Link
                to={`/course/${courseIdToUrlParam(review.courseId)}`}
                className='font-semibold text-gray-800 hover:underline dark:text-gray-200'
              >
                {spliceCourseCode(review.courseId, ' ')}
              </Link>
              <p className='mb-3 text-xs font-medium text-gray-600 dark:text-gray-400'>
                {timeSince(parseInt(review.timestamp, 10))}
              </p>
              <div>
                <CourseReview
                  canModify={false}
                  handleDelete={() => undefined}
                  openEditReview={() => undefined}
                  review={review}
                  attachment={ReviewAttachment.ScrollButton}
                />
              </div>
            </div>
          ))}

          <div ref={sentinelRef} className='h-px' />
          <div className='mt-4 text-center text-gray-500 dark:text-gray-400'>
            {query.isFetchingNextPage && <Spinner />}

            {query.isError && !query.isFetching && (
              <QueryError
                message='Failed to fetch reviews.'
                retry={() =>
                  query.isFetchNextPageError
                    ? query.fetchNextPage()
                    : query.refetch()
                }
              />
            )}

            {!query.isError && !query.hasNextPage && (
              <p>
                {reviews.length ? 'No more reviews to show' : 'No reviews yet.'}
              </p>
            )}
          </div>
        </div>
      </div>
      <JumpToTopButton />
    </Layout>
  );
};
