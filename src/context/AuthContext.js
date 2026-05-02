import React, { createContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [secureStoreReady, setSecureStoreReady] = useState(false);

  const API_URL = 'http://192.168.250.242:5000/api';

  useEffect(() => {
    initializeSecureStore();
  }, []);

  const initializeSecureStore = async () => {
    try {
      // Test if SecureStore is available
      await SecureStore.isAvailableAsync();
      setSecureStoreReady(true);
      checkAuthStatus();
    } catch (error) {
      console.warn('SecureStore not available, using fallback:', error);
      setSecureStoreReady(true);
      checkAuthStatus();
    }
  };

  const checkAuthStatus = async () => {
    if (!secureStoreReady) {
      return;
    }
    
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const adminToken = await SecureStore.getItemAsync('adminToken');
      
      if (token) {
        const response = await axios.get(`${API_URL}/auth/verify`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setUser(response.data.data.user);
        setIsAdmin(false);
      } else if (adminToken) {
        const response = await axios.get(`${API_URL}/admin/verify`, {
          headers: { Authorization: `Bearer ${adminToken}` }
        });
        setUser(response.data.admin);
        setIsAdmin(true);
      }
    } catch (error) {
      console.warn('Auth check failed:', error.message);
      // Don't show full error to avoid cluttering logs
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      const response = await axios.post(`${API_URL}/auth/login`, { email, password });
      const { user, token } = response.data.data;
      
      await SecureStore.setItemAsync('userToken', token);
      setUser(user);
      setIsAdmin(false);
      
      return { success: true };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.message || 'Login failed' 
      };
    }
  };

  const adminLogin = async (email, password) => {
    try {
      console.log('Attempting admin login with:', email);
      
      const response = await axios.post(`${API_URL}/admin/login`, { email, password });
      console.log('Admin login response:', response.data);
      
      const { admin, token } = response.data.data;
      
      await SecureStore.setItemAsync('adminToken', token);
      setUser(admin);
      setIsAdmin(true);
      
      return { success: true };
    } catch (error) {
      console.error('Admin login error:', error);
      console.error('Error response:', error.response?.data);
      
      let errorMessage = 'Admin login failed';
      
      if (error.code === 'ECONNREFUSED' || error.code === 'NETWORK_ERROR') {
        errorMessage = 'Cannot connect to server. Please check your internet connection.';
      } else if (error.response?.status === 401) {
        errorMessage = 'Invalid email or password';
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      
      return { 
        success: false, 
        error: errorMessage
      };
    }
  };

  const register = async (userData) => {
    try {
      const response = await axios.post(`${API_URL}/auth/register`, userData);
      const { user, token } = response.data.data;
      
      await SecureStore.setItemAsync('userToken', token);
      setUser(user);
      setIsAdmin(false);
      
      return { success: true };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.message || 'Registration failed' 
      };
    }
  };

  const logout = async () => {
    try {
      if (isAdmin) {
        await SecureStore.deleteItemAsync('adminToken');
      } else {
        await SecureStore.deleteItemAsync('userToken');
      }
      setUser(null);
      setIsAdmin(false);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAdmin,
        loading,
        login,
        adminLogin,
        register,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
