import { useQueries } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Pin,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';

import { AddToCalendarButton } from '../components/add-to-calendar-button';
import { CourseSearchBar } from '../components/course-search-bar';
import { Layout } from '../components/layout';
import { QueryError } from '../components/query-error';
import { Select } from '../components/ui/select';
import { VisualSchedule } from '../components/visual-schedule';
import {
  buildScheduleCalendarEvents,
  sanitizeForFilename,
} from '../lib/calendar';
import { scheduleCourseQuery } from '../lib/queries';
import {
  type BuilderBlock,
  DAY_LABELS,
  buildScheduleResults,
  formatScheduleMinutes,
  getBlockMeetingLabels,
  getCourseScheduleOptions,
  getScheduleConflicts,
} from '../lib/schedule-builder';
import {
  type StoredSchedule,
  type StoredTermSchedule,
  readStoredSchedule,
  writeStoredSchedule,
} from '../lib/schedule-builder-storage';
import {
  type CourseData,
  type SearchResults,
  getSearchIndex,
  updateSearchResults,
} from '../lib/search-index';
import {
  courseIdToUrlParam,
  getCurrentTerms,
  pluralize,
  spliceCourseCode,
} from '../lib/utils';

const { courses, instructors, coursesIndex, instructorsIndex } =
  getSearchIndex();

const formatResultCount = (count: number, truncated: boolean) =>
  `${pluralize(count, 'schedule')}${truncated ? ' shown' : ''}`;

const formatResultTime = (value: number | null) =>
  value === null ? 'No meeting time' : formatScheduleMinutes(value);

const getCalendarOrigin = () =>
  typeof window === 'undefined'
    ? 'https://mcgill.courses'
    : window.location.origin;

type ScheduleState = {
  selectedTerm: string;
  termSchedule: StoredTermSchedule;
};

const readPinnedOptionsFromUrl = (
  searchParams: URLSearchParams,
  selectedCourseIds: string[]
) =>
  Object.fromEntries(
    searchParams.getAll('pin').flatMap((value) => {
      const separatorIndex = value.indexOf(':');

      if (separatorIndex === -1) return [];

      const courseId = value.slice(0, separatorIndex).toUpperCase();
      const optionId = value.slice(separatorIndex + 1);

      return selectedCourseIds.includes(courseId) && optionId
        ? [[courseId, optionId]]
        : [];
    })
  );

const readUrlScheduleState = (
  searchParams: URLSearchParams,
  currentTerms: readonly string[]
): ScheduleState | undefined => {
  const hasScheduleParams = [
    'term',
    'course',
    'conflicts',
    'pin',
    'result',
  ].some((key) => searchParams.has(key));

  if (!hasScheduleParams) return undefined;

  const term = searchParams.get('term');

  const selectedTerm =
    term && currentTerms.includes(term) ? term : (currentTerms[0] ?? '');

  const selectedCourseIds = [
    ...new Set(
      searchParams
        .getAll('course')
        .filter(Boolean)
        .map((id) => id.toUpperCase())
    ),
  ];

  return {
    selectedTerm,
    termSchedule: {
      allowConflicts: searchParams.get('conflicts') === '1',
      pinnedOptions: readPinnedOptionsFromUrl(searchParams, selectedCourseIds),
      selectedCourseIds,
      selectedResultId: searchParams.get('result') ?? undefined,
    },
  };
};

const buildUrlSearchParams = (
  selectedTerm: string,
  termSchedule: StoredTermSchedule
) => {
  const searchParams = new URLSearchParams();

  searchParams.set('term', selectedTerm);

  termSchedule.selectedCourseIds.forEach((courseId) => {
    searchParams.append('course', courseId);
  });

  if (termSchedule.allowConflicts) {
    searchParams.set('conflicts', '1');
  }

  Object.entries(termSchedule.pinnedOptions)
    .sort(([left], [right]) => left.localeCompare(right))
    .forEach(([courseId, optionId]) => {
      searchParams.append('pin', `${courseId}:${optionId}`);
    });

  if (termSchedule.selectedResultId) {
    searchParams.set('result', termSchedule.selectedResultId);
  }

  return searchParams;
};

const buildShareUrl = (
  selectedTerm: string,
  termSchedule: StoredTermSchedule
) => {
  const searchParams = buildUrlSearchParams(selectedTerm, termSchedule);

  if (typeof window === 'undefined') {
    return `/schedule-builder?${searchParams.toString()}`;
  }

  const url = new URL(window.location.href);
  url.pathname = '/schedule-builder';
  url.search = searchParams.toString();
  url.hash = '';

  return url.toString();
};

const emptySchedule: StoredTermSchedule = {
  allowConflicts: false,
  pinnedOptions: {},
  selectedCourseIds: [],
};

const readSchedule = (
  terms: readonly string[],
  term?: string
): ScheduleState => {
  const stored = readStoredSchedule(terms);
  const selectedTerm = term ?? stored?.selectedTerm ?? terms[0];

  return {
    selectedTerm,
    termSchedule: stored?.schedulesByTerm[selectedTerm] ?? emptySchedule,
  };
};

export const ScheduleBuilder = () => {
  const currentTerms = useMemo(() => getCurrentTerms(), []);
  const [searchParams, setSearchParams] = useSearchParams();

  const [{ selectedTerm, termSchedule }, setSchedule] = useState(
    () =>
      readUrlScheduleState(searchParams, currentTerms) ??
      readSchedule(currentTerms)
  );

  const { allowConflicts, pinnedOptions, selectedCourseIds, selectedResultId } =
    termSchedule;

  const updateSchedule = (changes: Partial<StoredTermSchedule>) =>
    setSchedule({
      selectedTerm,
      termSchedule: { ...termSchedule, ...changes },
    });

  const [searchResults, setSearchResults] = useState<SearchResults>({
    query: '',
    courses: [],
    instructors: [],
  });

  const { selectedCourses, pending, unavailable } = useQueries({
    queries: selectedCourseIds.map(scheduleCourseQuery),
    combine: (queries) => ({
      selectedCourses: queries.flatMap(({ data }) =>
        data ? [data.course] : []
      ),
      pending: queries.some((query) => query.isPending),
      unavailable: queries.flatMap(({ data, refetch }, index) =>
        data ? [] : [{ id: selectedCourseIds[index], refetch }]
      ),
    }),
  });

  const visibleSearchResults = useMemo(
    () => ({
      query: searchResults.query,
      courses: searchResults.courses
        .filter(
          (course) =>
            !selectedCourseIds.includes(course._id) &&
            course.terms.includes(selectedTerm)
        )
        .slice(0, 6),
      instructors: [],
    }),
    [searchResults, selectedCourseIds, selectedTerm]
  );

  const build = useMemo(
    () =>
      buildScheduleResults(selectedCourses, selectedTerm, {
        allowConflicts,
        pinnedOptions,
      }),
    [allowConflicts, pinnedOptions, selectedCourses, selectedTerm]
  );

  const conflicts = useMemo(
    () => getScheduleConflicts(selectedCourses, selectedTerm, pinnedOptions),
    [pinnedOptions, selectedCourses, selectedTerm]
  );

  const results = build.results;

  const selectedResultIndex =
    selectedResultId === undefined
      ? -1
      : results.findIndex((result) => result.id === selectedResultId);

  const activeResultIndex = Math.max(selectedResultIndex, 0);
  const result = results[activeResultIndex];
  const resultCountLabel = formatResultCount(results.length, build.truncated);

  const currentTermSchedule = useMemo<StoredTermSchedule>(
    () => ({ ...termSchedule, selectedResultId: result?.id }),
    [termSchedule, result?.id]
  );

  const pinnedCourseIds = useMemo(
    () =>
      result?.options
        .filter((option) => pinnedOptions[option.courseId] === option.id)
        .map((option) => option.courseId) ?? [],
    [pinnedOptions, result]
  );

  const calendarPayload = useMemo(() => {
    if (!result) return null;

    const events = buildScheduleCalendarEvents(result.blocks, selectedTerm, {
      origin: getCalendarOrigin(),
    });

    if (events.length === 0) return null;

    const filename =
      sanitizeForFilename(
        `mcgill-courses-${selectedTerm}-schedule-${activeResultIndex + 1}`
      ) || 'mcgill-courses-schedule';

    return {
      events,
      filename: `${filename}.ics`,
      prodId: '-//mcgill.courses//ScheduleBuilder//EN',
    };
  }, [activeResultIndex, result, selectedTerm]);

  useEffect(() => {
    if (unavailable.length > 0) return;

    const previous = readStoredSchedule(currentTerms);

    const schedule: StoredSchedule = {
      schedulesByTerm: {
        ...(previous?.schedulesByTerm ?? {}),
        [selectedTerm]: currentTermSchedule,
      },
      selectedTerm,
    };

    writeStoredSchedule(schedule);

    setSearchParams(buildUrlSearchParams(selectedTerm, currentTermSchedule), {
      replace: true,
    });
  }, [
    currentTerms,
    currentTermSchedule,
    unavailable.length,
    selectedTerm,
    setSearchParams,
  ]);

  const addCourse = (course: CourseData) => {
    if (selectedCourseIds.includes(course._id)) return false;

    updateSchedule({ selectedCourseIds: [...selectedCourseIds, course._id] });

    return true;
  };

  const handleInputChange = (query: string) => {
    updateSearchResults(
      query,
      courses,
      instructors,
      coursesIndex,
      instructorsIndex,
      setSearchResults,
      {
        courseLimit: 150,
        courseSearchLimit: 250,
        instructorLimit: 0,
      }
    );
  };

  const resetSearch = () =>
    setSearchResults({
      query: '',
      courses: [],
      instructors: [],
    });

  const removeCourse = (courseId: string) => {
    const next = { ...pinnedOptions };
    delete next[courseId];

    updateSchedule({
      selectedCourseIds: selectedCourseIds.filter((id) => id !== courseId),
      pinnedOptions: next,
    });
  };

  const reset = () => {
    resetSearch();
    setSchedule({ selectedTerm, termSchedule: emptySchedule });
  };

  const copyShareUrl = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      toast.error('Failed to copy share URL');
      return;
    }

    try {
      await navigator.clipboard.writeText(
        buildShareUrl(selectedTerm, currentTermSchedule)
      );
      toast.success('Copied share URL');
    } catch {
      toast.error('Failed to copy share URL');
    }
  };

  const selectTerm = (term: string) => {
    if (term === selectedTerm) return;

    resetSearch();
    setSchedule(readSchedule(currentTerms, term));
  };

  const selectResultIndex = (index: number) => {
    if (results.length === 0) return;

    const indexWithinResults =
      ((index % results.length) + results.length) % results.length;
    const result = results[indexWithinResults];

    updateSchedule({ selectedResultId: result.id });
  };

  const togglePinnedBlock = (block: BuilderBlock) => {
    if (!result) return;

    const option = result.options.find(
      (option) => option.courseId === block.courseId
    );

    if (!option) return;

    const next = { ...pinnedOptions };

    if (next[option.courseId] === option.id) {
      delete next[option.courseId];
    } else {
      next[option.courseId] = option.id;
    }

    updateSchedule({ pinnedOptions: next });
  };

  if (!pending && unavailable.length > 0) {
    return (
      <Layout>
        {unavailable.map(({ id, refetch }) => (
          <div key={id} className='text-center dark:text-gray-200'>
            <QueryError
              message={`Could not load ${id}.`}
              retry={() => void refetch()}
            />
            <button
              className='cursor-pointer underline'
              onClick={() => removeCourse(id)}
              type='button'
            >
              Remove {id}
            </button>
          </div>
        ))}
      </Layout>
    );
  }

  return (
    <Layout>
      <Helmet>
        <title>Schedule Builder - mcgill.courses</title>
        <meta name='description' content='Build McGill course schedules.' />
      </Helmet>

      <div className='py-7'>
        <div className='mb-6'>
          <h1 className='text-2xl font-semibold tracking-tight text-gray-950 sm:text-3xl dark:text-gray-100'>
            Schedule Builder
          </h1>
        </div>

        <div className='grid gap-x-8 gap-y-6 xl:grid-cols-[300px_minmax(0,1fr)]'>
          <section>
            <div className='mb-2 text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400'>
              Term
            </div>
            <div className='relative z-20'>
              <Select
                options={currentTerms}
                setValue={selectTerm}
                value={selectedTerm}
              />
            </div>
          </section>

          <section>
            <div className='mb-2 text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400'>
              Options
            </div>
            <div className='flex min-h-10 items-center justify-between gap-3'>
              <label className='flex cursor-pointer items-center gap-2 rounded-xs px-3 py-2 text-sm font-medium text-gray-600 hover:bg-white hover:text-gray-950 dark:text-gray-400 dark:hover:bg-neutral-800 dark:hover:text-gray-100'>
                <input
                  checked={allowConflicts}
                  className='size-4 cursor-pointer rounded border-slate-300 text-red-600 focus:ring-red-500 dark:border-neutral-700 dark:bg-neutral-900'
                  onChange={(event) =>
                    updateSchedule({ allowConflicts: event.target.checked })
                  }
                  type='checkbox'
                />
                <span>Allow time conflicts</span>
              </label>
              <div className='flex items-center gap-2'>
                <button
                  aria-label='Copy share URL'
                  className='inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-gray-500 ring-1 ring-slate-200 hover:bg-white hover:text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 dark:text-gray-400 dark:ring-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-gray-100'
                  disabled={pending}
                  onClick={() => void copyShareUrl()}
                  title='Copy share URL'
                  type='button'
                >
                  <Copy className='size-4' />
                </button>
                <AddToCalendarButton
                  ariaLabel='Export schedule to calendar'
                  className='size-9 shrink-0 justify-center rounded-md border-transparent bg-transparent p-0 text-gray-500 shadow-none ring-1 ring-slate-200 hover:bg-white hover:text-gray-900 focus-visible:outline-red-500 disabled:cursor-not-allowed dark:text-gray-400 dark:ring-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-gray-100'
                  disabled={pending || !calendarPayload}
                  iconClassName='size-4'
                  payload={calendarPayload}
                  title={
                    calendarPayload
                      ? 'Export schedule to calendar'
                      : 'No schedule to export'
                  }
                  variant='ghost'
                />
                <button
                  aria-label='Start over'
                  className='inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-gray-500 ring-1 ring-slate-200 hover:bg-white hover:text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 dark:text-gray-400 dark:ring-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-gray-100'
                  onClick={reset}
                  title='Start over'
                  type='button'
                >
                  <RotateCcw className='size-4' />
                </button>
              </div>
            </div>
          </section>

          <section className='space-y-6 xl:sticky xl:top-24 xl:self-start'>
            <div>
              <div className='mb-2 text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400'>
                Search
              </div>
              <CourseSearchBar
                handleInputChange={handleInputChange}
                inputClassName='lg:min-w-0'
                onCourseSelect={addCourse}
                onResultClick={resetSearch}
                placeholder='Search courses'
                results={visibleSearchResults}
                showFocusBorder={false}
                showExploreButton={false}
                showInstructors={false}
              />
            </div>

            <div>
              <div className='mb-2 flex items-center justify-between gap-3'>
                <div className='text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400'>
                  Courses
                </div>
                <div className='text-xs font-medium text-gray-500 dark:text-gray-400'>
                  {pending ? 'Loading…' : selectedCourses.length}
                </div>
              </div>
              {selectedCourseIds.length > 0 ? (
                <div className='divide-y divide-slate-200 overflow-hidden rounded-md bg-white/70 ring-1 ring-slate-200 dark:divide-neutral-800 dark:bg-neutral-900/40 dark:ring-neutral-800'>
                  {selectedCourses.map((course) => {
                    const selectedOption = result?.options.find(
                      (option) => option.courseId === course._id
                    );
                    const pinned =
                      selectedOption !== undefined &&
                      pinnedOptions[course._id] === selectedOption.id;

                    return (
                      <div
                        className='group p-3 hover:bg-white dark:hover:bg-neutral-900/60'
                        key={course._id}
                      >
                        <div className='flex items-start justify-between gap-3'>
                          <div className='min-w-0'>
                            <Link
                              className='group/link block min-w-0 cursor-pointer rounded-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500'
                              to={`/course/${courseIdToUrlParam(course._id)}`}
                            >
                              <div className='flex min-w-0 items-center gap-1.5 text-sm font-semibold text-gray-950 group-hover/link:text-red-700 dark:text-gray-100 dark:group-hover/link:text-red-300'>
                                <span className='truncate'>
                                  {spliceCourseCode(course._id, ' ')}
                                </span>
                                {pinned && (
                                  <span
                                    aria-label='Pinned section'
                                    className='shrink-0 text-red-600 dark:text-red-400'
                                    title='Pinned section'
                                  >
                                    <Pin className='size-3.5' />
                                  </span>
                                )}
                              </div>
                              <div className='truncate text-xs text-gray-500 group-hover/link:text-red-700 dark:text-gray-400 dark:group-hover/link:text-red-300'>
                                {course.title}
                              </div>
                            </Link>
                            {selectedOption ? (
                              <div className='mt-2 space-y-1'>
                                {selectedOption.blocks.map(
                                  (block, blockIndex) => (
                                    <div
                                      className='space-y-0.5'
                                      key={`${block.display}-${block.crn}-${blockIndex}`}
                                    >
                                      <div className='flex flex-wrap items-center gap-1.5 text-xs font-medium text-gray-600 dark:text-gray-300'>
                                        <span>
                                          {block.display || 'Section'}
                                        </span>
                                      </div>
                                      {getBlockMeetingLabels(block).map(
                                        (label) => (
                                          <div
                                            className='truncate text-[11px] text-gray-500 dark:text-gray-400'
                                            key={label}
                                          >
                                            {label}
                                          </div>
                                        )
                                      )}
                                      <div className='truncate text-[11px] text-gray-500 dark:text-gray-400'>
                                        {block.location ||
                                          block.campus ||
                                          'Location TBA'}
                                      </div>
                                      <div className='truncate text-[11px] text-gray-500 dark:text-gray-400'>
                                        {block.crn
                                          ? `CRN ${block.crn}`
                                          : 'CRN unavailable'}
                                      </div>
                                    </div>
                                  )
                                )}
                              </div>
                            ) : (
                              <div className='mt-2 text-xs font-medium text-gray-500 dark:text-gray-400'>
                                {pluralize(
                                  getCourseScheduleOptions(course, selectedTerm)
                                    .length,
                                  'section'
                                )}
                              </div>
                            )}
                          </div>
                          <button
                            aria-label={`Remove ${course._id}`}
                            className='cursor-pointer rounded-md p-1.5 text-gray-400 hover:bg-slate-100 hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 dark:hover:bg-neutral-800 dark:hover:text-red-300'
                            onClick={() => removeCourse(course._id)}
                            title={`Remove ${course._id}`}
                            type='button'
                          >
                            <Trash2 className='size-4' />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className='border-t border-slate-200 py-4 text-sm text-gray-500 dark:border-neutral-800 dark:text-gray-400'>
                  No courses selected
                </div>
              )}
            </div>
          </section>

          <section className='min-w-0'>
            <div className='mb-2 text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400'>
              Schedule
            </div>
            <div className='mb-4 flex flex-col gap-3 border-slate-200 pb-4 md:flex-row md:items-center md:justify-between dark:border-neutral-800'>
              <div className='flex flex-wrap items-center gap-x-3 gap-y-1 text-sm'>
                <span className='font-semibold text-gray-950 dark:text-gray-100'>
                  {pending ? 'Loading schedule…' : resultCountLabel}
                </span>
                {!pending && result && (
                  <span className='text-gray-500 dark:text-gray-400'>
                    {formatResultTime(result.earliestStart)} to{' '}
                    {formatResultTime(result.latestEnd)} ·{' '}
                    {pluralize(result.dayCount, 'day', 'days')}
                  </span>
                )}
              </div>
              <div className='flex items-center overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-slate-200 dark:bg-neutral-800 dark:ring-neutral-700'>
                <button
                  aria-label='Previous schedule'
                  className='inline-flex size-9 cursor-pointer items-center justify-center text-gray-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-gray-300 dark:text-gray-200 dark:hover:bg-neutral-700 dark:disabled:text-gray-600'
                  disabled={pending || results.length === 0}
                  onClick={() => selectResultIndex(activeResultIndex - 1)}
                  title='Previous schedule'
                  type='button'
                >
                  <ArrowLeft className='size-4' />
                </button>
                <div
                  aria-live='polite'
                  className='min-w-20 border-x border-slate-200 px-3 py-2 text-center text-sm font-medium text-gray-700 transition-colors dark:border-neutral-700 dark:text-gray-200'
                >
                  {results.length > 0 ? activeResultIndex + 1 : 0} /{' '}
                  {results.length}
                </div>
                <button
                  aria-label='Next schedule'
                  className='inline-flex size-9 cursor-pointer items-center justify-center text-gray-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-gray-300 dark:text-gray-200 dark:hover:bg-neutral-700 dark:disabled:text-gray-600'
                  disabled={pending || results.length === 0}
                  onClick={() => selectResultIndex(activeResultIndex + 1)}
                  title='Next schedule'
                  type='button'
                >
                  <ArrowRight className='size-4' />
                </button>
              </div>
            </div>

            {pending ? (
              <div className='min-h-[520px]' aria-busy='true' />
            ) : selectedCourses.length === 0 ? (
              <div className='flex min-h-[520px] items-center justify-center rounded-md border border-dashed border-slate-300 bg-white/60 text-sm font-medium text-gray-500 shadow-sm transition-colors duration-200 dark:border-neutral-800 dark:bg-neutral-900/40 dark:text-gray-400'>
                No courses selected
              </div>
            ) : build.missingCourses.length > 0 ? (
              <div className='rounded-md bg-amber-50/80 px-4 py-3 text-sm text-amber-900 shadow-sm ring-1 ring-amber-100 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900/40'>
                No sections in {selectedTerm}:{' '}
                {build.missingCourses.map((course) => course._id).join(', ')}
              </div>
            ) : result ? (
              <div className='space-y-3'>
                <VisualSchedule
                  blocks={result.blocks}
                  onBlockClick={togglePinnedBlock}
                  pinnedCourseIds={pinnedCourseIds}
                />
              </div>
            ) : conflicts.length > 0 ? (
              <div className='overflow-hidden rounded-md bg-white/70 shadow-sm ring-1 ring-slate-200 dark:bg-neutral-900/40 dark:ring-neutral-800'>
                <div className='border-b border-slate-100 px-4 py-3 dark:border-neutral-800'>
                  <div className='text-sm font-semibold text-gray-950 dark:text-gray-100'>
                    No non-conflicting schedules found
                  </div>
                  <div className='mt-1 text-sm text-gray-500 dark:text-gray-400'>
                    {pluralize(conflicts.length, 'overlap')} in {selectedTerm}
                  </div>
                </div>
                <div className='divide-y divide-slate-100 dark:divide-neutral-800'>
                  {conflicts.slice(0, 8).map((conflict) => {
                    const time = `${DAY_LABELS[conflict.day] ?? conflict.day} · ${formatScheduleMinutes(conflict.start)} - ${formatScheduleMinutes(conflict.end)}`;
                    const left = `${spliceCourseCode(
                      conflict.left.courseId,
                      ' '
                    )} ${conflict.left.display || 'Section'}`;
                    const right = `${spliceCourseCode(
                      conflict.right.courseId,
                      ' '
                    )} ${conflict.right.display || 'Section'}`;

                    return (
                      <div
                        className='grid gap-2 px-4 py-3 text-sm transition-colors duration-150 hover:bg-slate-50/80 md:grid-cols-[minmax(0,1fr)_170px_minmax(0,1fr)] md:items-center dark:hover:bg-neutral-800/50'
                        key={`${left}-${right}-${conflict.day}-${conflict.start}-${conflict.end}`}
                      >
                        <div className='min-w-0'>
                          <div className='truncate font-semibold text-gray-950 dark:text-gray-100'>
                            {left}
                          </div>
                          <div className='truncate text-xs text-gray-500 dark:text-gray-400'>
                            {conflict.left.location ||
                              conflict.left.campus ||
                              'Location TBA'}
                          </div>
                        </div>
                        <div className='rounded-sm bg-amber-50 px-2 py-1 text-center text-xs font-medium whitespace-nowrap text-amber-900 ring-1 ring-amber-200/70 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900/60'>
                          {time}
                        </div>
                        <div className='min-w-0 md:text-right'>
                          <div className='truncate font-semibold text-gray-950 dark:text-gray-100'>
                            {right}
                          </div>
                          <div className='truncate text-xs text-gray-500 dark:text-gray-400'>
                            {conflict.right.location ||
                              conflict.right.campus ||
                              'Location TBA'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {conflicts.length > 8 && (
                  <div className='border-t border-slate-100 px-4 py-3 text-sm font-medium text-gray-500 dark:border-neutral-800 dark:text-gray-400'>
                    {pluralize(conflicts.length - 8, 'more overlap')}
                  </div>
                )}
              </div>
            ) : (
              <div className='flex min-h-[520px] items-center justify-center rounded-md bg-white/70 p-6 text-center text-sm font-medium text-gray-500 shadow-sm ring-1 ring-slate-200 dark:bg-neutral-900/40 dark:text-gray-400 dark:ring-neutral-800'>
                No non-conflicting schedules found
              </div>
            )}
          </section>
        </div>
      </div>
    </Layout>
  );
};
