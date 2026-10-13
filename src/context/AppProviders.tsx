import React from 'react';
import { ThemeProvider } from './ThemeContext';
import { UserProvider } from './UserContext';
import { AppDataProvider } from './AppDataContext';
import { SettingsProvider } from './SettingsContext';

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
