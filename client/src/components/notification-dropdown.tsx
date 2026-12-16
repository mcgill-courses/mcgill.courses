import { Menu, Transition } from '@headlessui/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Circle, Trash2 } from 'lucide-react';
import { Fragment, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';

import { api } from '../lib/api';
import type { Notification } from '../lib/types';
import { courseIdToUrlParam, spliceCourseCode } from '../lib/utils';
import { CourseReview, ReviewAttachment } from './course-review';

const notificationsKey = (userId: string) => ['notifications', userId] as const;

const NotificationItem = ({ notification }: { notification: Notification }) => {
  const { review, seen } = notification;
  const { courseId, userId: creatorId } = review;

  const queryClient = useQueryClient();
  const queryKey = notificationsKey(notification.userId);

  const ref = useRef<HTMLDivElement>(null);

  const { mutate, isPending, variables } = useMutation({
    mutationKey: queryKey,
    mutationFn: (action: 'read' | 'delete') =>
      action === 'read'
        ? api.updateNotification(courseId, creatorId, true)
        : api.deleteNotification(courseId, creatorId),
    onSuccess: (_, action) => {
      queryClient.setQueryData<Notification[]>(queryKey, (items) =>
        items?.flatMap((item) => {
          if (
            item.review.courseId !== courseId ||
            item.review.userId !== creatorId
          ) {
            return [item];
          }

          return action === 'read' ? [{ ...item, seen: true }] : [];
        })
      );

      if (action === 'delete') {
        toast.success('Successfully deleted notification');
      }
    },
    onError: (_, action) => {
      toast.error(
        action === 'read'
          ? 'Failed to update notification'
          : 'Failed to delete notification'
      );
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: queryKey }) === 1) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });

  useEffect(() => {
    if (seen || !ref.current) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        mutate('read');
      }
    });

    observer.observe(ref.current);

    return () => observer.disconnect();
  }, [seen, mutate]);

  return (
    <Menu.Item
      as='div'
      ref={ref}
      className='m-2'
      onClick={(event) => event.preventDefault()}
    >
      <div className='mb-2 flex items-center'>
        <div className='flex items-center gap-x-1'>
          <p className='font-semibold text-gray-800 dark:text-gray-200'>
            <Link to={`/course/${courseIdToUrlParam(courseId)}`}>
              {spliceCourseCode(courseId, ' ')}
            </Link>
          </p>
          {!seen && <Circle className='size-2 fill-red-400 text-red-400' />}
        </div>
        <button
          aria-label={`Delete notification for ${courseId}`}
          className='ml-auto text-right text-gray-700 hover:text-gray-900 dark:text-gray-300 dark:hover:text-gray-50'
          disabled={isPending && variables === 'delete'}
          onClick={() => mutate('delete')}
          type='button'
        >
          <Trash2 size={16} />
        </button>
      </div>
      <CourseReview
        className='rounded-md'
        review={review}
        canModify={false}
        handleDelete={() => undefined}
        openEditReview={() => undefined}
        attachment={ReviewAttachment.ScrollButton}
      />
    </Menu.Item>
  );
};

export const NotificationDropdown = ({ userId }: { userId: string }) => {
  const {
    data: notifications,
    isPending,
    refetch,
  } = useQuery({
    queryKey: notificationsKey(userId),
    queryFn: ({ signal }) => api.getNotifications(signal),
  });

  return (
    <div className='z-30 mr-2 text-right lg:mr-0'>
      <Menu as='div' className='relative inline-block text-left'>
        <Menu.Button
          aria-label='Notifications'
          className='m-2 inline-flex cursor-pointer justify-center text-sm font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white'
        >
          <div className='relative'>
            <Bell
              className='-mr-1 ml-2 size-5 text-neutral-500 dark:text-gray-400'
              aria-hidden='true'
            />
            {notifications?.some((notification) => !notification.seen) && (
              <div className='absolute top-px right-[-3px] size-2 rounded-full bg-red-600' />
            )}
          </div>
        </Menu.Button>
        <Transition
          as={Fragment}
          enter='transition ease-out duration-100'
          enterFrom='transform opacity-0 scale-95'
          enterTo='transform opacity-100 scale-100'
          leave='transition ease-in duration-75'
          leaveFrom='transform opacity-100 scale-100'
          leaveTo='transform opacity-0 scale-95'
        >
          <Menu.Items className='styled-scrollbar absolute -right-8 z-30 mt-2 max-h-[min(800px,calc(100dvh-5rem))] max-w-[325px] origin-top-right divide-y divide-gray-100 overflow-auto rounded-md bg-slate-100 shadow-lg md:max-w-[800px] dark:bg-neutral-900'>
            <div className='p-2'>
              {notifications?.length ? (
                notifications.map((notification) => (
                  <NotificationItem
                    key={`${notification.review.courseId}-${notification.review.userId}`}
                    notification={notification}
                  />
                ))
              ) : (
                <p className='w-[325px] p-1 text-sm leading-6 font-medium text-gray-600 dark:text-gray-300'>
                  {isPending ? (
                    'Loading notifications…'
                  ) : notifications ? (
                    'All caught up! Subscribe to courses to get notified when a user leaves a review.'
                  ) : (
                    <Menu.Item
                      as='button'
                      onClick={(event) => {
                        event.preventDefault();
                        void refetch();
                      }}
                    >
                      Failed to get notifications. Try again
                    </Menu.Item>
                  )}
                </p>
              )}
            </div>
          </Menu.Items>
        </Transition>
      </Menu>
    </div>
  );
};
