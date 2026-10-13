import React from 'react';
import { ThemeProvider } from './ThemeContext';
import { UserProvider } from './UserContext';
import { SettingsProvider } from './SettingsContext';
import { AppDataProvider } from './AppDataContext';

export const AppProviders: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ThemeProvider>
    <UserProvider>
      <SettingsProvider>
        <AppDataProvider>{children}</AppDataProvider>
      </SettingsProvider>
    </UserProvider>
  </ThemeProvider>
);
