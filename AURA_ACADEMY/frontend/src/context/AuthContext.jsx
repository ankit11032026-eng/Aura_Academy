import React, { createContext, useCallback, useEffect, useState } from 'react';
import { authAPI, handleApiError } from '../utils/api';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Initialize auth from localStorage
  useEffect(() => {
    const initAuth = async () => {
      try {
        const token = localStorage.getItem('token');
        const storedUser = localStorage.getItem('user');

        if (token && storedUser) {
          setUser(JSON.parse(storedUser));
          setIsAuthenticated(true);

          // Verify token validity
          try {
            const response = await authAPI.getCurrentUser();
            setUser(response.data.data);
          } catch {
            // Token might be expired, clear it
            logout();
          }
        }
      } catch (err) {
        console.error('Auth init error:', err);
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  // Login function
  const login = useCallback(async (email, password) => {
    setLoading(true);
    setError(null);

    try {
      const response = await authAPI.login(email, password);
      const { user, token, refreshToken } = response.data.data;

      // Store tokens
      localStorage.setItem('token', token);
      localStorage.setItem('refreshToken', refreshToken);
      localStorage.setItem('user', JSON.stringify(user));

      setUser(user);
      setIsAuthenticated(true);

      return { success: true, user };
    } catch (err) {
      const errorData = handleApiError(err);
      setError(errorData.message);
      return { success: false, error: errorData };
    } finally {
      setLoading(false);
    }
  }, []);

  // Register function
  const register = useCallback(async (formData) => {
    setLoading(true);
    setError(null);

    try {
      const response = await authAPI.registerStudent(formData);
      return { success: true, data: response.data.data };
    } catch (err) {
      const errorData = handleApiError(err);
      setError(errorData.message);
      return { success: false, error: errorData };
    } finally {
      setLoading(false);
    }
  }, []);

  // Logout function
  const logout = useCallback(async () => {
    try {
      await authAPI.logout();
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      setUser(null);
      setIsAuthenticated(false);
      setError(null);
    }
  }, []);

  // Update profile function
  const updateProfile = useCallback(async (formData) => {
    setLoading(true);
    setError(null);

    try {
      const response = await authAPI.updateProfile(formData);
      const updatedUser = response.data.data;
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return { success: true, user: updatedUser };
    } catch (err) {
      const errorData = handleApiError(err);
      setError(errorData.message);
      return { success: false, error: errorData };
    } finally {
      setLoading(false);
    }
  }, []);

  // Change password function
  const changePassword = useCallback(async (currentPassword, newPassword) => {
    setLoading(true);
    setError(null);

    try {
      await authAPI.changePassword({
        currentPassword,
        newPassword,
        confirmPassword: newPassword,
      });
      return { success: true };
    } catch (err) {
      const errorData = handleApiError(err);
      setError(errorData.message);
      return { success: false, error: errorData };
    } finally {
      setLoading(false);
    }
  }, []);

  const value = {
    user,
    loading,
    error,
    isAuthenticated,
    login,
    register,
    logout,
    updateProfile,
    changePassword,
    setUser,
    setError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Custom hook for using auth context
export const useAuth = () => {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
