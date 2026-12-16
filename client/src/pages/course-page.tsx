import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';

import { AddReviewForm } from '../components/add-review-form';
import { CourseAverages } from '../components/course-averages';
import { CourseInfo } from '../components/course-info';
import { CourseRequirements } from '../components/course-requirements';
import { CourseReview, ReviewAttachment } from '../components/course-review';
import { CourseReviewPrompt } from '../components/course-review-prompt';
import { CourseSchedule } from '../components/course-schedule';
import { EditReviewForm } from '../components/edit-review-form';
import { FinalExamRow } from '../components/final-exam-row';
import { Layout } from '../components/layout';
import { QueryError } from '../components/query-error';
import { ReviewEmptyPrompt } from '../components/review-empty-prompt';
import {
  ReviewFilter,
  defaultReviewFilters,
  filterReviews,
} from '../components/review-filter';
import { useAuth } from '../hooks/use-auth';
import { api } from '../lib/api';
import { courseInteractionsQuery, courseQuery } from '../lib/queries';
import type { GetCourseByIdPayload, Review } from '../lib/types';
import { getCurrentTerms, getReviewAnchorId } from '../lib/utils';
import { Loading } from './loading';
import { NotFound } from './not-found';

export const CoursePage = () => {
  const { id = '' } = useParams();
  const courseId = id.replace('-', '').toUpperCase();

  const { data, isPending, refetch } = useQuery(courseQuery(courseId));

  if (isPending) return <Loading />;
  if (data === null) return <NotFound />;

  if (data === undefined) {
    return (
      <Layout>
        <QueryError
          message='Failed to load course information'
          retry={() => refetch()}
        />
      </Layout>
    );
  }

  return <CourseDetails key={courseId} {...data} />;
};

const CourseDetails = ({
  course: rawCourse,
  reviews: allReviews,
  courseAverages,
}: GetCourseByIdPayload) => {
  const user = useAuth();
  const queryClient = useQueryClient();

  const course = useMemo(() => {
    const terms = getCurrentTerms();

    return {
      ...rawCourse,
      terms: rawCourse.terms.filter((term) => terms.includes(term)),
    };
  }, [rawCourse]);

  const interactionsQuery = courseInteractionsQuery(course._id, user?.id);
  const { data, isError, refetch } = useQuery(interactionsQuery);
  const interactions = user ? data?.interactions : [];

  const [addReviewOpen, setAddReviewOpen] = useState(false);
  const [editReviewOpen, setEditReviewOpen] = useState(false);
  const [highlightedReviewId, setHighlightedReviewId] = useState<string | null>(
    null
  );
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [filters, setFilters] = useState(defaultReviewFilters);

  const showingReviews = useMemo(
    () => filterReviews(allReviews, filters),
    [allReviews, filters]
  );

  const [searchParams] = useSearchParams();
  const reviewId = searchParams.get('review');
  const lastScrollTarget = useRef<string | null>(null);

  useEffect(() => {
    if (!reviewId || lastScrollTarget.current === reviewId) return;

    const desktop = window.matchMedia('(min-width: 1024px)').matches;
    const elementId = `${desktop ? 'desktop' : 'mobile'}-review-${reviewId}`;
    const element = document.getElementById(elementId);

    if (!element) {
      if (
        !showAllReviews &&
        allReviews.some((review) => review.userId === reviewId)
      )
        setShowAllReviews(true);

      return;
    }

    const frame = requestAnimationFrame(() => {
      lastScrollTarget.current = reviewId;
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedReviewId(elementId);
    });

    return () => cancelAnimationFrame(frame);
  }, [allReviews, reviewId, showAllReviews]);

  useEffect(() => {
    if (!highlightedReviewId) return;

    const timeout = window.setTimeout(() => setHighlightedReviewId(null), 1600);

    return () => window.clearTimeout(timeout);
  }, [highlightedReviewId]);

  const userReview = showingReviews.find((r) => r.userId === user?.id);
  const canReview = Boolean(
    user && !allReviews.some((r) => r.userId === user.id)
  );

  const handleSubmit = (successMessage: string) => {
    return (res: Response) => {
      if (res.ok) {
        toast.success(successMessage);
        setAddReviewOpen(false);
        queryClient.invalidateQueries({
          queryKey: courseQuery(course._id).queryKey,
        });
        queryClient.invalidateQueries({ queryKey: interactionsQuery.queryKey });
      } else {
        toast.error('An error occurred');
      }
    };
  };

  const handleDelete = async (review: Review) => {
    const res = await api.deleteReview(review.courseId);
    handleSubmit('Review deleted successfully')(res);
    if (res.ok) localStorage.removeItem(course._id);
  };

  const updateLikes = (review: Review) => (likes: number) => {
    queryClient.setQueryData(
      courseQuery(course._id).queryKey,
      (current) =>
        current && {
          ...current,
          reviews: current.reviews.map((r) =>
            r.userId === review.userId ? { ...r, likes } : r
          ),
        }
    );

    return queryClient.invalidateQueries({
      queryKey: interactionsQuery.queryKey,
    });
  };

  const reviewFilter = (
    <ReviewFilter
      course={course}
      filters={filters}
      onChange={(next) => {
        setFilters(next);
        setShowAllReviews(false);
      }}
    />
  );

  return (
    <Layout>
      <Helmet>
        <title>
          {course._id} - {course.title} - mcgill.courses
        </title>
        <meta name='description' content={course.description} />

        <meta property='og:type' content='website' />
        <meta
          property='og:url'
          content={`https://mcgill.courses/${course._id}`}
        />
        <meta
          property='og:title'
          content={`${course._id}- ${course.title} - mcgill.courses`}
        />
        <meta property='og:description' content={course.description} />

        <meta
          property='twitter:url'
          content={`https://mcgill.courses/${course._id}`}
        />
        <meta
          property='twitter:title'
          content={`${course._id}- ${course.title} - mcgill.courses`}
        />
        <meta property='twitter:description' content={course.description} />
      </Helmet>

      <div className='mx-auto mt-10 max-w-6xl md:mt-0'>
        <CourseInfo course={course} reviews={showingReviews} />
        {isError && (
          <QueryError
            message='Failed to load review interactions'
            retry={() => refetch()}
          />
        )}
        <div className='py-2.5' />
        <div className='hidden gap-x-6 lg:grid lg:grid-cols-5'>
          <div className='col-span-3'>
            <FinalExamRow course={course} className='mb-4' />
            <CourseSchedule
              course={course}
              className={canReview ? 'mb-4' : ''}
            />
            {canReview && (
              <CourseReviewPrompt
                openAddReview={() => setAddReviewOpen(true)}
              />
            )}
            <div className='py-2' />
            {allReviews.length > 0 ? (
              <div className='mb-2'>{reviewFilter}</div>
            ) : (
              <ReviewEmptyPrompt className='my-8'>
                No reviews have been left for this course yet, be the first!
              </ReviewEmptyPrompt>
            )}
            <div className='w-full shadow-sm'>
              {userReview &&
                (() => {
                  const desktopAnchorId = `desktop-${getReviewAnchorId(userReview)}`;

                  return (
                    <CourseReview
                      anchorId={desktopAnchorId}
                      highlighted={highlightedReviewId === desktopAnchorId}
                      canModify={Boolean(user && userReview.userId === user.id)}
                      handleDelete={() => handleDelete(userReview)}
                      openEditReview={() => setEditReviewOpen(true)}
                      review={userReview}
                      interactions={interactions}
                      attachment={ReviewAttachment.CopyButton}
                      updateLikes={updateLikes(userReview)}
                    />
                  );
                })()}
              {showingReviews.length > 0
                ? showingReviews
                    .filter((review) =>
                      user ? review.userId !== user.id : true
                    )
                    .slice(0, showAllReviews ? showingReviews.length : 8)
                    .map((review) => {
                      const desktopAnchorId = `desktop-${getReviewAnchorId(review)}`;

                      return (
                        <CourseReview
                          anchorId={desktopAnchorId}
                          highlighted={highlightedReviewId === desktopAnchorId}
                          canModify={Boolean(user && review.userId === user.id)}
                          interactions={interactions}
                          handleDelete={() => handleDelete(review)}
                          key={desktopAnchorId}
                          openEditReview={() => setEditReviewOpen(true)}
                          review={review}
                          attachment={ReviewAttachment.CopyButton}
                          updateLikes={updateLikes(review)}
                        />
                      );
                    })
                : allReviews.length > 0 && (
                    <ReviewEmptyPrompt className='my-8'>
                      No reviews have been left for this course with this
                      instructor yet.
                    </ReviewEmptyPrompt>
                  )}
            </div>
            {!showAllReviews && showingReviews.length > 8 && (
              <div className='flex justify-center text-gray-400 dark:text-neutral-500'>
                <button
                  className='size-full border border-dashed border-neutral-400 py-2 dark:border-neutral-500'
                  onClick={() => setShowAllReviews(true)}
                >
                  Show all {showingReviews.length} reviews
                </button>
              </div>
            )}
          </div>

          <div className='col-span-2 flex flex-col gap-5'>
            <CourseRequirements course={course} />
            {courseAverages && courseAverages.length >= 1 && (
              <CourseAverages course={course} averages={courseAverages} />
            )}
          </div>
        </div>
        <div className='flex flex-col lg:hidden'>
          <div className='mb-4 flex'>
            <CourseRequirements course={course} />
          </div>

          <div className='mb-4 flex'>
            {courseAverages && courseAverages.length >= 1 && (
              <CourseAverages course={course} averages={courseAverages} />
            )}
          </div>
          <FinalExamRow course={course} className='mb-4' />
          <CourseSchedule course={course} />
          <div className='mt-4 flex w-full flex-row justify-between'>
            <div className='w-full'>
              {canReview && (
                <CourseReviewPrompt
                  openAddReview={() => setAddReviewOpen(true)}
                />
              )}
              {allReviews.length > 0 ? (
                <div className='my-2'>{reviewFilter}</div>
              ) : (
                <ReviewEmptyPrompt className='my-8'>
                  No reviews have been left for this course yet, be the first!
                </ReviewEmptyPrompt>
              )}
              <div className='w-full shadow-sm'>
                {userReview &&
                  (() => {
                    const mobileAnchorId = `mobile-${getReviewAnchorId(userReview)}`;

                    return (
                      <CourseReview
                        anchorId={mobileAnchorId}
                        highlighted={highlightedReviewId === mobileAnchorId}
                        canModify={Boolean(
                          user && userReview.userId === user.id
                        )}
                        handleDelete={() => handleDelete(userReview)}
                        openEditReview={() => setEditReviewOpen(true)}
                        review={userReview}
                        interactions={interactions}
                        attachment={ReviewAttachment.CopyButton}
                        updateLikes={updateLikes(userReview)}
                      />
                    );
                  })()}
                {showingReviews.length > 0
                  ? showingReviews
                      .filter((review) =>
                        user ? review.userId !== user.id : true
                      )
                      .slice(0, showAllReviews ? showingReviews.length : 8)
                      .map((review) => {
                        const mobileAnchorId = `mobile-${getReviewAnchorId(review)}`;

                        return (
                          <CourseReview
                            anchorId={mobileAnchorId}
                            highlighted={highlightedReviewId === mobileAnchorId}
                            canModify={Boolean(
                              user && review.userId === user.id
                            )}
                            handleDelete={() => handleDelete(review)}
                            key={mobileAnchorId}
                            openEditReview={() => setEditReviewOpen(true)}
                            review={review}
                            interactions={interactions}
                            attachment={ReviewAttachment.CopyButton}
                            updateLikes={updateLikes(review)}
                          />
                        );
                      })
                  : allReviews.length > 0 && (
                      <ReviewEmptyPrompt className='my-8'>
                        No reviews have been left for this course with this
                        instructor yet.
                      </ReviewEmptyPrompt>
                    )}
              </div>
              {!showAllReviews && showingReviews.length > 8 && (
                <div className='flex justify-center text-gray-400 dark:text-neutral-500'>
                  <button
                    className='size-full border border-dashed border-neutral-400 py-2 dark:border-neutral-500'
                    onClick={() => setShowAllReviews(true)}
                  >
                    Show all {showingReviews.length} reviews
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        <AddReviewForm
          course={course}
          open={addReviewOpen}
          onClose={() => setAddReviewOpen(false)}
          handleSubmit={handleSubmit('Review added successfully')}
        />
        {userReview && (
          <EditReviewForm
            course={course}
            open={editReviewOpen}
            onClose={() => setEditReviewOpen(false)}
            review={userReview}
            handleSubmit={handleSubmit('Review edited successfully')}
          />
        )}
      </div>
    </Layout>
  );
};
