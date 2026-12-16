import type { AddOrUpdateReviewBody } from '../lib/types';
import type { CourseAverage } from '../lib/types';
import type { CourseFilter } from '../lib/types';
import type { GetCourseByIdPayload } from '../lib/types';
import type { GetCoursesPayload } from '../lib/types';
import type { GetInstructorPayload } from '../lib/types';
import type { GetInteractionKindPayload } from '../lib/types';
import type { GetReviewsPayload } from '../lib/types';
import type { GetUserInteractionForCoursePayload } from '../lib/types';
import type { InteractionKind } from '../lib/types';
import type { Notification } from '../lib/types';
import type { Subscription } from '../lib/types';
import type { UserResponse } from '../lib/types';
import type { SearchResults } from './search-index';

const prefix = '/api';

type Params = Record<string, string | number | boolean | undefined>;

const buildQuery = (path: string, params: Params) => {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) query.set(key, String(value));
  }

  return query.size ? `${path}?${query}` : path;
};

const checked = (response: Response, endpoint: string) => {
  if (!response.ok) {
    throw new Error(
      `request to ${endpoint} failed with status ${response.status}`
    );
  }

  return response;
};

const get = async <T>(endpoint: string, signal?: AbortSignal): Promise<T> =>
  checked(await fetch(prefix + endpoint, { signal }), endpoint).json();

const write = async (
  method: 'POST' | 'PUT' | 'DELETE',
  endpoint: string,
  body: unknown
) => {
  const response = await fetch(prefix + endpoint, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  return checked(response, endpoint);
};

export const api = {
  async getCourseAverages(
    courseId?: string,
    signal?: AbortSignal
  ): Promise<CourseAverage[]> {
    return get<CourseAverage[]>(
      buildQuery('/course-averages', {
        course_id: courseId,
      }),
      signal
    );
  },

  async getSubscription(
    courseId: string,
    signal?: AbortSignal
  ): Promise<Subscription | null> {
    return get<Subscription | null>(
      `/subscriptions/${encodeURIComponent(courseId)}`,
      signal
    );
  },

  async getSubscriptions(signal?: AbortSignal): Promise<Subscription[]> {
    return get<Subscription[]>('/subscriptions', signal);
  },

  async addSubscription(courseId: string): Promise<Response> {
    return write('POST', '/subscriptions', { course_id: courseId });
  },

  async removeSubscription(courseId: string): Promise<Response> {
    return write('DELETE', '/subscriptions', { course_id: courseId });
  },

  async getReviews(
    params?: {
      courseId?: string;
      instructorName?: string;
      limit?: number;
      offset?: number;
      sorted?: boolean;
      userId?: string;
      withUserCount?: boolean;
    },
    signal?: AbortSignal
  ): Promise<GetReviewsPayload> {
    return get<GetReviewsPayload>(
      buildQuery('/reviews', {
        course_id: params?.courseId,
        instructor_name: params?.instructorName,
        limit: params?.limit,
        offset: params?.offset,
        sorted: params?.sorted,
        user_id: params?.userId,
        with_user_count: params?.withUserCount,
      }),
      signal
    );
  },

  async getLikedReviews(signal?: AbortSignal): Promise<GetReviewsPayload> {
    return get<GetReviewsPayload>('/reviews/liked', signal);
  },

  async addReview(values: AddOrUpdateReviewBody): Promise<Response> {
    return fetch(prefix + '/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
  },

  async updateReview(values: AddOrUpdateReviewBody): Promise<Response> {
    return fetch(prefix + '/reviews', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
  },

  async deleteReview(courseId: string): Promise<Response> {
    return fetch(prefix + '/reviews', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ course_id: courseId }),
    });
  },

  async getInteractions(
    courseId: string,
    userId: string,
    signal?: AbortSignal
  ): Promise<GetInteractionKindPayload> {
    return get<GetInteractionKindPayload>(
      buildQuery('/interactions', { course_id: courseId, user_id: userId }),
      signal
    );
  },

  async getUserInteractionsForCourse(
    courseId: string,
    signal?: AbortSignal
  ): Promise<GetUserInteractionForCoursePayload> {
    return get<GetUserInteractionForCoursePayload>(
      `/interactions/${courseId}`,
      signal
    );
  },

  async addInteraction(
    kind: InteractionKind,
    courseId: string,
    userId: string
  ): Promise<Response> {
    return write('POST', '/interactions', {
      kind,
      course_id: courseId,
      user_id: userId,
    });
  },

  async removeInteraction(courseId: string, userId: string): Promise<Response> {
    return write('DELETE', '/interactions', {
      course_id: courseId,
      user_id: userId,
    });
  },

  async getNotifications(signal?: AbortSignal): Promise<Notification[]> {
    return get<Notification[]>('/notifications', signal);
  },

  async updateNotification(
    courseId: string,
    creatorId: string,
    seen: boolean
  ): Promise<Response> {
    return write('PUT', '/notifications', {
      course_id: courseId,
      creator_id: creatorId,
      seen: seen,
    });
  },

  async deleteNotification(
    courseId: string,
    userId: string
  ): Promise<Response> {
    return write('DELETE', '/notifications', {
      course_id: courseId,
      user_id: userId,
    });
  },

  async search(query: string, signal?: AbortSignal): Promise<SearchResults> {
    return get<SearchResults>(
      `/search?query=${encodeURIComponent(query)}`,
      signal
    );
  },

  async getCourseById(
    id: string | undefined,
    params?: {
      withAverages?: boolean;
      withReviews?: boolean;
    },
    signal?: AbortSignal
  ): Promise<GetCourseByIdPayload | null> {
    const endpoint = buildQuery(`/courses/${encodeURIComponent(id ?? '')}`, {
      with_averages: params?.withAverages ?? true,
      with_reviews: params?.withReviews ?? true,
    });

    const response = await fetch(prefix + endpoint, { signal });

    if (response.status === 404) return null;

    return checked(response, endpoint).json();
  },

  async getCourses(
    limit: number,
    offset: number,
    withCourseCount?: boolean,
    filters?: CourseFilter,
    signal?: AbortSignal
  ): Promise<GetCoursesPayload> {
    return get<GetCoursesPayload>(
      buildQuery(`/courses`, {
        levels: filters?.levels?.join(','),
        limit,
        offset,
        query: filters?.query,
        sortReverse: filters?.sortReverse,
        sortType: filters?.sortType,
        subjects: filters?.subjects?.join(','),
        terms: filters?.terms?.join(','),
        with_course_count: withCourseCount,
      }),
      signal
    );
  },

  async getInstructor(
    name: string,
    signal?: AbortSignal
  ): Promise<GetInstructorPayload> {
    return get<GetInstructorPayload>(
      `/instructors/${encodeURIComponent(name)}`,
      signal
    );
  },

  async getUser(signal?: AbortSignal): Promise<UserResponse> {
    return get<UserResponse>('/user', signal);
  },
};
