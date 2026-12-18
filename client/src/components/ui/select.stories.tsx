import type { Meta, StoryObj } from '@storybook/react-vite';
import { useArgs } from 'storybook/preview-api';
import { fn } from 'storybook/test';

import { Select } from './select';

const meta = {
  component: Select,
  args: {
    options: ['foo', 'bar', 'baz'],
    value: 'foo',
    setValue: fn(),
  },
  render: function Render(args) {
    const [, updateArgs] = useArgs();

    return (
      <Select
        {...args}
        setValue={(value) => {
          args.setValue(value);
          updateArgs({ value });
        }}
      />
    );
  },
} satisfies Meta<typeof Select>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default = {} satisfies Story;
