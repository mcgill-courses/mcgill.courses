type QueryErrorProps = {
  message: string;
  retry: () => void;
};

export const QueryError = ({ message, retry }: QueryErrorProps) => (
  <div
    role='alert'
    className='py-8 text-center text-gray-700 dark:text-gray-300'
  >
    <p>{message}</p>
    <button
      type='button'
      className='mt-2 cursor-pointer font-medium text-red-600 hover:underline dark:text-red-400'
      onClick={retry}
    >
      Try again
    </button>
  </div>
);
