import React from 'react';
import { StoreProvider } from '../context/StoreContext';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <StoreProvider>{children}</StoreProvider>;
};

export default AppProvider;
