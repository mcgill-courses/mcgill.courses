import { Tab } from '@headlessui/react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, m } from 'framer-motion';
import {
  ExternalLink,
  Leaf,
  MessageSquareText,
  Snowflake,
  Sun,
} from 'lucide-react';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useParams } from 'react-router-dom';
import { twMerge } from 'tailwind-merge';

import { CourseInfoStats } from '../components/course-info-stats';
import { CourseReview, ReviewAttachment } from '../components/course-review';
import { Layout } from '../components/layout';
import { QueryError } from '../components/query-error';
import { ReviewEmptyPrompt } from '../components/review-empty-prompt';
import { useAuth } from '../hooks/use-auth';
import { api } from '../lib/api';
import type { Course, Review } from '../lib/types';
import {
  courseIdToUrlParam,
  getCurrentTerm,
  getCurrentTerms,
} from '../lib/utils';
import { Loading } from './loading';
import { NotFound } from './not-found';

export const Instructor = () => {
  const { name = '' } = useParams<{ name: string }>();

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['instructor', name],
    queryFn: ({ signal }) => api.getInstructor(name, signal),
    enabled: Boolean(name),
    retry: false,
  });

  if (!name) return <NotFound />;
  if (isPending) return <Loading />;

  if (isError && !data) {
    return (
      <Layout>
        <QueryError
          message='Failed to fetch instructor'
          retry={() => refetch()}
        />
      </Layout>
    );
  }

  if (!data?.instructor) return <NotFound />;

  return (
    <InstructorDetails
      key={name}
      name={data.instructor.name}
      courses={data.courses}
      reviews={data.reviews}
    />
  );
};

type InstructorDetailsProps = {
  name: string;
  courses: Course[];
  reviews: Review[];
};

const InstructorDetails = ({
  name,
  courses,
  reviews,
}: InstructorDetailsProps) => {
  const user = useAuth();
  const currentTerm = getCurrentTerm();

  const [activeTab, setActiveTab] = useState(currentTerm);
  const [showAllReviews, setShowAllReviews] = useState(false);

  const orderedReviews = user
    ? [
        ...reviews.filter((review) => review.userId === user.id),
        ...reviews.filter((review) => review.userId !== user.id),
      ]
    : reviews;

  const reviewCount = reviews.length;
  const reviewLabel = reviewCount === 1 ? 'review' : 'reviews';

  const orderedTerms = [
    currentTerm,
    ...getCurrentTerms().filter((term) => term !== currentTerm),
  ];

  const tabItems = [
    ...orderedTerms.flatMap((term) => {
      const termCourses = courses.filter((course) =>
        course.instructors.some(
          (instructor) => instructor.name === name && instructor.term === term
        )
      );

      if (termCourses.length === 0) {
        return [];
      }

      const season = term.split(' ')[0].toLowerCase();

      const icon =
        season === 'fall' ? (
          <Leaf size={14} className='shrink-0 stroke-orange-700' />
        ) : season === 'winter' ? (
          <Snowflake size={14} className='shrink-0 stroke-sky-500' />
        ) : (
          <Sun size={14} className='shrink-0 stroke-amber-500' />
        );

      return [
        {
          courses: termCourses,
          icon,
          id: term,
          name: term,
        },
      ];
    }),
    {
      courses,
      icon: null,
      id: 'all',
      name: 'All',
    },
  ];

  const selectedTabIndex = tabItems.findIndex((tab) => tab.id === activeTab);
  const selectedIndex =
    selectedTabIndex === -1 ? tabItems.length - 1 : selectedTabIndex;
  const selectedTab = tabItems[selectedIndex];

  return (
    <Layout>
      <Helmet>
        <title>{name} - mcgill.courses</title>

        <meta property='og:type' content='website' />
        <meta property='og:url' content={`https://mcgill.courses/explore`} />
        <meta property='og:title' content={`${name}- mcgill.courses`} />

        <meta
          property='twitter:url'
          content={`https://mcgill.courses/explore`}
        />
        <meta property='twitter:title' content={`${name}- mcgill.courses`} />
      </Helmet>

      <div className='mx-auto mt-10 max-w-5xl'>
        <div className='rounded-md bg-slate-50 px-6 pt-6 pb-10 dark:bg-neutral-800'>
          <div className='mb-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center'>
            <h1 className='text-3xl font-semibold wrap-break-word text-gray-800 dark:text-gray-200'>
              {name}
            </h1>
            <div className='flex flex-nowrap items-center gap-2'>
              <div className='flex h-6 shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2 text-xs font-medium text-gray-700 dark:bg-neutral-700 dark:text-gray-300'>
                <MessageSquareText size={13} className='stroke-current' />
                {reviewCount} {reviewLabel}
              </div>
              <a
                href={`https://www.mcgill.ca/search/?query=${encodeURIComponent(name)}`}
                className='my-auto shrink-0 dark:text-gray-200'
                target='_blank'
              >
                <ExternalLink
                  size={20}
                  className='ml-1 transition-colors duration-300 hover:stroke-red-600'
                />
              </a>
            </div>
          </div>

          <div className='grid grid-cols-1 gap-6 md:grid-cols-2'>
            <div>
              <Tab.Group
                selectedIndex={selectedIndex}
                onChange={(index) => setActiveTab(tabItems[index].id)}
              >
                <div className='styled-scrollbar overflow-x-auto'>
                  <Tab.List className='flex w-max min-w-full border-b border-slate-200 dark:border-neutral-700'>
                    {tabItems.map(({ courses, icon, id, name }) => (
                      <Tab
                        key={id}
                        className={({ selected }) =>
                          twMerge(
                            'flex min-h-12 min-w-max flex-1 cursor-pointer items-center justify-center gap-2 border-b-2 px-3 py-2 text-sm font-semibold whitespace-nowrap transition focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500',
                            selected
                              ? 'border-mcgill-red text-gray-950 dark:text-gray-100'
                              : 'border-transparent text-gray-500 hover:text-gray-950 dark:text-gray-400 dark:hover:text-gray-100'
                          )
                        }
                      >
                        {icon}
                        {name}{' '}
                        <span className='text-xs font-medium text-gray-400 dark:text-gray-500'>
                          {courses.length}
                        </span>
                      </Tab>
                    ))}
                  </Tab.List>
                </div>
                <div className='mt-4'>
                  <AnimatePresence mode='wait'>
                    <m.div
                      key={selectedTab.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -12 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                    >
                      {selectedTab.courses.length > 0 ? (
                        <div className='styled-scrollbar grid grid-cols-2 gap-2 overflow-y-scroll md:max-h-72 lg:max-h-44'>
                          {selectedTab.courses.map((course) => (
                            <Link
                              key={course._id}
                              to={`/course/${courseIdToUrlParam(course._id)}`}
                              className='group flex flex-col rounded px-3 py-2 transition'
                            >
                              <span className='text-sm font-semibold text-gray-800 transition group-hover:text-red-600 dark:text-gray-100'>
                                {course._id}
                              </span>
                              <span className='text-xs text-gray-600 dark:text-gray-400'>
                                {course.title}
                              </span>
                            </Link>
                          ))}
                        </div>
                      ) : (
                        <p className='text-sm text-gray-500 dark:text-gray-400'>
                          This professor hasn't taught any courses yet.
                        </p>
                      )}
                    </m.div>
                  </AnimatePresence>
                </div>
              </Tab.Group>
            </div>

            <div className='sm:mt-4 md:mt-0 md:flex md:justify-center'>
              {reviewCount !== 0 ? (
                <div>
                  <CourseInfoStats
                    variant='large'
                    reviews={reviews}
                    className='hidden flex-row gap-y-5 sm:flex md:flex-col lg:flex-row lg:gap-x-6'
                  />
                  <CourseInfoStats
                    variant='small'
                    reviews={reviews}
                    className='xs:flex flex-row sm:hidden'
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
      <div className='mx-auto mt-6 max-w-5xl'>
        <div>
          {orderedReviews
            .slice(0, showAllReviews ? reviewCount : 8)
            .map((review) => (
              <CourseReview
                canModify={false}
                handleDelete={() => undefined}
                includeTaughtBy={false}
                key={`${review.courseId}-${review.userId}`}
                openEditReview={() => undefined}
                review={review}
                attachment={ReviewAttachment.ScrollButton}
              />
            ))}
        </div>
        {!showAllReviews && reviewCount > 8 && (
          <div className='flex justify-center text-gray-400 dark:text-neutral-500'>
            <button
              className='size-full border border-dashed border-neutral-400 py-2 dark:border-neutral-500'
              onClick={() => setShowAllReviews(true)}
            >
              Show all {reviewCount} {reviewLabel}
            </button>
          </div>
        )}
        {reviewCount === 0 && (
          <ReviewEmptyPrompt className='my-8'>
            No reviews have been left for this instructor yet, be the first!
          </ReviewEmptyPrompt>
        )}
      </div>
    </Layout>
  );
};
