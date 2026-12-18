import type { Meta, StoryObj } from '@storybook/react-vite';
import { useArgs } from 'storybook/preview-api';
import { fn } from 'storybook/test';

import { Autocomplete } from './autocomplete';

const meta = {
  component: Autocomplete,
  args: {
    options: ['foo', 'bar', 'baz'],
    value: 'foo',
    setValue: fn(),
  },
  render: function Render(args) {
    const [, updateArgs] = useArgs();

    return (
      <Autocomplete
        {...args}
        setValue={(value) => {
          args.setValue(value);
          updateArgs({ value });
        }}
      />
    );
  },
} satisfies Meta<typeof Autocomplete>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;

export const Empty = { args: { value: undefined } } satisfies Story;
