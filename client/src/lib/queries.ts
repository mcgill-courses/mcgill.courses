import { queryOptions } from '@tanstack/react-query';

import { api } from './api';

export const courseQuery = (id: string) =>
  queryOptions({
    queryKey: ['course', id],
    queryFn: ({ signal }) => api.getCourseById(id, undefined, signal),
  });

export const scheduleCourseQuery = (id: string) =>
  queryOptions({
    queryKey: ['scheduleCourse', id],
    queryFn: ({ signal }) =>
      api.getCourseById(
        id,
        { withAverages: false, withReviews: false },
        signal
      ),
    staleTime: 5 * 60 * 1000,
  });

export const courseInteractionsQuery = (courseId: string, userId?: string) =>
  queryOptions({
    queryKey: ['courseInteractions', courseId, userId],
    queryFn: ({ signal }) => api.getUserInteractionsForCourse(courseId, signal),
    enabled: Boolean(userId),
  });
