import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { toast } from 'sonner';

import { api } from './api';
import { spliceCourseCode } from './utils';

export const subscriptionQuery = (courseId: string, userId?: string) =>
  queryOptions({
    enabled: Boolean(userId),
    queryKey: ['subscription', courseId, userId],
    queryFn: ({ signal }) => api.getSubscription(courseId, signal),
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    retry: false,
  });

export const subscriptionsQuery = (userId?: string) =>
  queryOptions({
    enabled: Boolean(userId),
    queryKey: ['subscriptions', userId],
    queryFn: ({ signal }) => api.getSubscriptions(signal),
  });

type SubscriptionChange = {
  courseId: string;
  subscribe: boolean;
};

export const useSubscriptionMutation = (userId?: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ courseId, subscribe }: SubscriptionChange) =>
      subscribe
        ? api.addSubscription(courseId)
        : api.removeSubscription(courseId),
    onSuccess: async (_, { courseId, subscribe }) => {
      if (!userId) return;

      const detail = subscriptionQuery(courseId, userId).queryKey;
      const list = subscriptionsQuery(userId).queryKey;
      const subscription = { courseId, userId };

      await client.cancelQueries({ queryKey: detail });

      client.setQueryData(detail, subscribe ? subscription : null);
      client.setQueryData(list, (previous) => {
        if (!previous) return;

        const others = previous.filter((item) => item.courseId !== courseId);

        return subscribe ? [...others, subscription] : others;
      });

      const course = spliceCourseCode(courseId, ' ');

      toast.success(
        subscribe
          ? `Subscribed to course ${course}`
          : `Unsubscribed from course ${course}`
      );

      await Promise.all([
        client.invalidateQueries({ queryKey: list }),
        !subscribe &&
          client.invalidateQueries({ queryKey: ['notifications', userId] }),
      ]);
    },
    onError: (_, { courseId, subscribe }) => {
      const course = spliceCourseCode(courseId, ' ');

      toast.error(
        subscribe
          ? `Failed to subscribe to course ${course}`
          : `Failed to unsubscribe from course ${course}`
      );
    },
  });
};
