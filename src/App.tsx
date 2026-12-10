import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { AuthProvider } from './core/context/AuthContext';
import { ThemeProvider } from './core/context/ThemeContext';
import { ToastProvider } from './core/ui/Toast';
import { UpdateToast } from './core/components/UpdateToast';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <ThemeProvider>
        <ToastProvider>
          <RouterProvider router={router} />
          <UpdateToast />
        </ToastProvider>
      </ThemeProvider>
    </AuthProvider>
  );
};
