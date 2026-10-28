import React from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../api/queryClient';
import { ThemeProvider } from './ThemeContext';
import { UserProvider } from './UserContext';
import { SettingsProvider } from './SettingsContext';
import { AppDataProvider } from './AppDataContext';

export const AppProviders: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <UserProvider>
        <SettingsProvider>
          <AppDataProvider>{children}</AppDataProvider>
        </SettingsProvider>
      </UserProvider>
    </ThemeProvider>
  </QueryClientProvider>
);
