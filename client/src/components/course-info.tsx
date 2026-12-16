import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  BellOff,
  ExternalLink,
  GraduationCap,
  MessageSquareText,
} from 'lucide-react';
import { useEffect } from 'react';
import { toast } from 'sonner';

import { useAuth } from '../hooks/use-auth';
import {
  subscriptionQuery,
  useSubscriptionMutation,
} from '../lib/subscriptions';
import type { Course, Review } from '../lib/types';
import { CourseDescription } from './course-description';
import { CourseInfoStats } from './course-info-stats';
import { CourseTerms } from './course-terms';

type CourseInfoProps = {
  course: Course;
  reviews: Review[];
};

export const CourseInfo = ({ course, reviews }: CourseInfoProps) => {
  const user = useAuth();

  const subscription = useQuery(subscriptionQuery(course._id, user?.id));
  const mutation = useSubscriptionMutation(user?.id);

  useEffect(() => {
    if (!subscription.isLoadingError) return;

    toast.error(
      `Failed to check subscription for course ${course.subject} ${course.code}`
    );
  }, [course.code, course.subject, subscription.isLoadingError]);

  const isSubscribed = Boolean(subscription.data);
  const BellIcon = isSubscribed ? BellOff : Bell;
  const action = isSubscribed ? 'Unsubscribe from' : 'Subscribe to';

  const reviewCount = reviews.length;
  const reviewLabel = reviewCount === 1 ? 'review' : 'reviews';

  return (
    <div className='relative flex w-full flex-row rounded-md bg-slate-50 p-6 shadow-sm md:mt-10 dark:bg-neutral-800'>
      <div className='flex w-full flex-col md:w-7/12'>
        <div className='flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center'>
          <h1 className='text-3xl font-semibold text-gray-800 dark:text-gray-200'>
            {course.subject} {course.code}
          </h1>
          <div className='flex flex-nowrap items-center gap-2'>
            <div className='flex h-6 shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2 text-xs font-medium text-gray-700 dark:bg-neutral-700 dark:text-gray-300'>
              <GraduationCap size={13} className='stroke-current' />
              {course.credits} {course.credits === '1' ? 'Credit' : 'Credits'}
            </div>
            <div className='flex h-6 shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2 text-xs font-medium text-gray-700 dark:bg-neutral-700 dark:text-gray-300'>
              <MessageSquareText size={13} className='stroke-current' />
              {reviewCount} {reviewLabel}
            </div>
            {user && (
              <button
                type='button'
                aria-label={`${action} ${course.subject} ${course.code}`}
                className='my-auto ml-1 shrink-0 cursor-pointer text-gray-800 transition-colors duration-300 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-200 dark:hover:text-red-600'
                disabled={subscription.data === undefined || mutation.isPending}
                onClick={() =>
                  mutation.mutate({
                    courseId: course._id,
                    subscribe: !isSubscribed,
                  })
                }
              >
                <BellIcon size={20} className='stroke-current' />
              </button>
            )}
            {course.url ? (
              <a
                href={course.url}
                className='my-auto shrink-0 dark:text-gray-200'
                target='_blank'
              >
                <ExternalLink
                  size={20}
                  className='ml-1 transition-colors duration-300 hover:stroke-red-600'
                />
              </a>
            ) : null}
          </div>
        </div>
        <div className='py-1' />
        <h2 className='text-2xl text-gray-800 dark:text-gray-200'>
          {course.title}
        </h2>
        <CourseTerms course={course} variant='large' />
        <div className='py-1' />
        <p className='wrap-break-word text-gray-500 dark:text-gray-400'>
          <CourseDescription description={course.description} />
        </p>
        <div className='grow py-3' />
        <CourseInfoStats
          className='mb-4 flex-row sm:hidden'
          reviews={reviews}
        />
        <CourseInfoStats
          className='hidden flex-row gap-x-6 sm:mb-6 sm:flex md:mb-0 md:hidden'
          variant='medium'
          reviews={reviews}
        />
      </div>
      <div className='hidden w-5/12 items-center justify-center rounded-md bg-neutral-50 py-4 md:mx-5 md:flex lg:ml-12 xl:justify-start dark:bg-neutral-800'>
        <CourseInfoStats
          variant='large'
          reviews={reviews}
          className='flex-col gap-y-5 lg:mr-8 lg:flex-row lg:gap-x-6'
        />
      </div>
    </div>
  );
};
