import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/700.css';
import { withThemeByClassName } from '@storybook/addon-themes';
import type { Decorator, Preview } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LazyMotion, domAnimation } from 'framer-motion';
import { MemoryRouter } from 'react-router-dom';

import '../src/index.css';
import { DarkModeContext } from '../src/providers/dark-mode-provider';

const queryClient = new QueryClient();

const withProviders: Decorator = (Story, { globals }) => (
  <MemoryRouter>
    <QueryClientProvider client={queryClient}>
      <DarkModeContext.Provider value={[globals.theme === 'dark', () => {}]}>
        <LazyMotion features={domAnimation}>
          <Story />
        </LazyMotion>
      </DarkModeContext.Provider>
    </QueryClientProvider>
  </MemoryRouter>
);

export default {
  decorators: [
    withProviders,
    withThemeByClassName({
      themes: { light: 'bg-slate-100', dark: 'dark bg-neutral-900' },
      defaultTheme: 'light',
    }),
  ],
  tags: ['autodocs'],
} satisfies Preview;
