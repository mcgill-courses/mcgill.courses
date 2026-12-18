import type { Meta, StoryObj } from '@storybook/react-vite';
import { useArgs } from 'storybook/preview-api';
import { fn } from 'storybook/test';

import { MultiSelect } from './multi-select';

const meta = {
  component: MultiSelect,
  args: {
    options: ['foo', 'bar', 'baz', 'qux'],
    values: ['foo', 'bar'],
    setValues: fn(),
  },
  render: function Render(args) {
    const [, updateArgs] = useArgs();

    return (
      <MultiSelect
        {...args}
        setValues={(values) => {
          args.setValues(values);
          updateArgs({ values });
        }}
      />
    );
  },
} satisfies Meta<typeof MultiSelect>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;

export const Empty = { args: { values: [] } } satisfies Story;
