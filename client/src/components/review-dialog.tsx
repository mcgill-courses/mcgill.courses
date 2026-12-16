import { Dialog, Transition } from '@headlessui/react';
import { Form, Formik } from 'formik';
import { Fragment } from 'react';
import { toast } from 'sonner';

import type { Course, Review } from '../lib/types';
import {
  ReviewForm,
  ReviewFormInitialValues,
  ReviewSchema,
} from './review-form';

type ReviewDialogProps = {
  course: Course;
  review?: Review;
  open: boolean;
  onClose: () => void;
  onSubmit: (values: ReviewFormInitialValues) => void;
  pending: boolean;
};

export const ReviewDialog = ({
  course,
  review,
  open,
  onClose,
  onSubmit,
  pending,
}: ReviewDialogProps) => {
  const initialValues: ReviewFormInitialValues = {
    content: review?.content ?? '',
    difficulty: review?.difficulty ?? 0,
    instructors: review?.instructors ?? [],
    rating: review?.rating ?? 0,
  };

  const handleClose = () => {
    if (pending) return;

    onClose();
    toast.success('Review draft saved');
  };

  return (
    <Transition appear show={open} as={Fragment}>
      <Dialog as='div' className='relative z-50' onClose={handleClose}>
        <Transition.Child
          as={Fragment}
          enter='ease-out duration-200'
          enterFrom='opacity-0'
          enterTo='opacity-100'
          leave='ease-in duration-200'
          leaveFrom='opacity-100'
          leaveTo='opacity-0'
        >
          <div className='fixed inset-0 bg-black/25' />
        </Transition.Child>

        <div className='fixed inset-y-0 left-0 w-screen overflow-y-auto'>
          <div className='flex min-h-full items-center justify-center p-4 text-center'>
            <Transition.Child
              as={Fragment}
              enter='ease-out duration-200'
              enterFrom='opacity-0 scale-95'
              enterTo='opacity-100 scale-100'
              leave='ease-in duration-150'
              leaveFrom='opacity-100 scale-100'
              leaveTo='opacity-0 scale-95'
            >
              <Dialog.Panel className='w-[448px] overflow-hidden rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all dark:bg-neutral-800'>
                <Dialog.Title
                  as='h3'
                  className='mb-4 text-lg leading-6 font-medium text-gray-900 dark:text-gray-200'
                >
                  {`${review ? 'Editing review of' : 'Reviewing'} ${course.subject} ${course.code} - ${course.title}`}
                </Dialog.Title>

                <Formik
                  initialValues={initialValues}
                  validationSchema={ReviewSchema}
                  onSubmit={onSubmit}
                >
                  {({ values, setFieldValue, resetForm }) => (
                    <Form>
                      <fieldset disabled={pending}>
                        <ReviewForm
                          course={course}
                          values={values}
                          setFieldValue={setFieldValue}
                          resetForm={resetForm}
                        />
                      </fieldset>
                    </Form>
                  )}
                </Formik>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};
