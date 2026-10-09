import React from 'react';
import { ThemeProvider } from './ThemeContext';
import { UserProvider } from './UserContext';
import { AppDataProvider } from './AppDataContext';

export const AppProviders: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ThemeProvider>
    <UserProvider>
      <AppDataProvider>{children}</AppDataProvider>
    </UserProvider>
  </ThemeProvider>
);
