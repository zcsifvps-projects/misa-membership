import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole, Permission } from '@/types';
import { getPermissionsForRole, hasPermission, hasAnyPermission, hasAllPermissions } from '@/config/permissions';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string, otp?: string) => Promise<void>;
  logout: () => void;
  register: (userData: RegisterData) => Promise<void>;
  refreshUser: () => Promise<void>;
  hasRole: (roles: UserRole[]) => boolean;
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (permissions: Permission[]) => boolean;
  hasAllPermissions: (permissions: Permission[]) => boolean;
  getUserPermissions: () => Permission[];
}

interface RegisterData {
  accountType: 'individual' | 'institutional' | 'student';
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  organization?: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check for stored token and validate it
    const token = localStorage.getItem('authToken');
    if (token) {
      validateToken(token);
    } else {
      setIsLoading(false);
    }
  }, []);

  const validateToken = async (token: string) => {
    // Only a real "you are not logged in" answer (401/403) discards the saved token. Before, a slow or
    // restarting server, a 5xx error or a dropped connection wiped it, which logged people out on refresh.
    // Now we retry a few times and keep the token if the server simply cannot be reached.
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const response = await fetch('/api/auth/me', {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });
          if (response.ok) {
            const data = await response.json();
            setUser({
              ...data.user,
              permissions: getPermissionsForRole(data.user.role),
            });
            localStorage.setItem('authToken', token);
            return;
          }
          if (response.status === 401 || response.status === 403) {
            localStorage.removeItem('authToken');
            return;
          }
        } catch (error) {
          console.error('Token validation attempt failed:', error);
        }
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      // Still unreachable: keep the token so the next refresh works once the server is back.
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string, otp?: string) => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password, ...(otp ? { otp } : {}) }),
      });

      if (!response.ok) {
        const error = await response.json();
        // `code` lets the sign-in screen ask for the two-factor code (2FA_REQUIRED) instead of showing a failure.
        throw Object.assign(new Error(error.error || 'Login failed'), { code: error.code as string | undefined });
      }

      const data = await response.json();
      const userWithPermissions = {
        ...data.user,
        permissions: getPermissionsForRole(data.user.role),
        lastLogin: new Date().toISOString(),
      };

      setUser(userWithPermissions);
      localStorage.setItem('authToken', data.token);
      setIsLoading(false);
    } catch (error) {
      setIsLoading(false);
      throw error;
    }
  };

  const logout = () => {
    const token = localStorage.getItem('authToken');
    setUser(null);
    setIsLoading(false);
    localStorage.removeItem('authToken');
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    }).catch(console.error);
  };

  const register = async (userData: RegisterData) => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: userData.email,
          password: userData.password,
          firstName: userData.firstName,
          lastName: userData.lastName,
          membershipCategory: userData.accountType === 'institutional' ? 'institutional' : 'individual',
          membershipTier: userData.accountType === 'institutional' ? 'institutional' : userData.accountType === 'student' ? 'student' : 'bronze',
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Registration failed');
      }

      const data = await response.json();
      const userWithPermissions = {
        ...data.user,
        permissions: getPermissionsForRole(data.user.role),
      };

      setUser(userWithPermissions);
      if (data.token) {
        localStorage.setItem('authToken', data.token);
      }
      setIsLoading(false);
    } catch (error) {
      setIsLoading(false);
      throw error;
    }
  };

  const refreshUser = async () => {
    const token = localStorage.getItem('authToken');
    if (!token) return;
    try {
      const response = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
      if (response.ok) {
        const data = await response.json();
        setUser({ ...data.user, permissions: getPermissionsForRole(data.user.role) });
      }
    } catch (error) {
      console.error('Failed to refresh user:', error);
    }
  };

  const hasRole = (roles: UserRole[]) => {
    return user ? roles.includes(user.role) : false;
  };

  const checkPermission = (permission: Permission) => {
    return hasPermission(user?.permissions || [], permission);
  };

  const checkAnyPermission = (permissions: Permission[]) => {
    return hasAnyPermission(user?.permissions || [], permissions);
  };

  const checkAllPermissions = (permissions: Permission[]) => {
    return hasAllPermissions(user?.permissions || [], permissions);
  };

  const getUserPermissions = () => {
    return user?.permissions || [];
  };

  return (
    <AuthContext.Provider 
      value={{ 
        user, 
        isAuthenticated: !!user, 
        isLoading, 
        login,
        logout,
        register,
        refreshUser,
        hasRole,
        hasPermission: checkPermission,
        hasAnyPermission: checkAnyPermission,
        hasAllPermissions: checkAllPermissions,
        getUserPermissions,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
