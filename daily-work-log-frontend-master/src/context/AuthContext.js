import React, { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { authService } from '../services/authService';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

// הטוקן מהשרת לא כולל את שם המשתמש, לכן שומרים את השם שמגיע בתשובת ההתחברות
const NAME_KEY = 'userFullName';
const withName = (decoded) => ({ ...decoded, fullName: decoded.fullName || localStorage.getItem(NAME_KEY) || '' });

// קריאת הטוקן השמור כבר ברינדור הראשון – כך רענון דף לא זורק משתמש מחובר למסך ההתחברות
const readStoredUser = () => {
  try {
    const token = localStorage.getItem('token');
    if (!token) return null;
    const decoded = jwtDecode(token);
    return decoded.exp * 1000 > Date.now() ? withName(decoded) : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readStoredUser);
  const [isAuthenticated, setIsAuthenticated] = useState(() => readStoredUser() !== null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // Check if user is already logged in
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const decodedToken = jwtDecode(token);
        const currentTime = Date.now() / 1000;
        
        if (decodedToken.exp < currentTime) {
          // Token expired
          logout();
        } else {
          // Valid token
          setUser(withName(decodedToken));
          setIsAuthenticated(true);
        }
      } catch (error) {
        console.error('Invalid token:', error);
        logout();
      }
    }
    setIsLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = async (credentials) => {
    try {
      setIsLoading(true);
      const response = await authService.login(credentials);
      const { token, fullName } = response.data;

      localStorage.setItem('token', token);
      if (fullName) localStorage.setItem(NAME_KEY, fullName);
      const decodedToken = withName(jwtDecode(token));
      setUser(decodedToken);
      setIsAuthenticated(true);
      
      // Redirect based on role
      if (decodedToken.role === 'Manager') {
        navigate('/manager');
      } else {
        navigate('/');
      }
      
      return { success: true };
    } catch (error) {
      return { 
        success: false, 
        message: error.response?.data?.message || 'Login failed. Please try again.' 
      };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem(NAME_KEY);
    setUser(null);
    setIsAuthenticated(false);
    navigate('/login');
  };

  const value = {
    user,
    isAuthenticated,
    isLoading,
    login,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
