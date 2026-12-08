import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Permission, UserRole } from '@/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Lock, ShieldAlert } from 'lucide-react';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRoles?: UserRole[];
  requiredPermissions?: Permission[];
  requireAll?: boolean; // If true, requires all permissions; if false, requires any
  fallback?: ReactNode;
}

export const ProtectedRoute = ({
  children,
  requiredRoles,
  requiredPermissions,
  requireAll = false,
  fallback,
}: ProtectedRouteProps) => {
  const { user, isAuthenticated, isLoading, hasRole, hasPermission, hasAnyPermission, hasAllPermissions } = useAuth();
  const location = useLocation();

  // While the auth check is still in flight (e.g. on page refresh), wait —
  // do NOT redirect to login until we know the real auth state.
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="h-8 w-8 border-2 border-gray-300 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }
  // Check if user is authenticated
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Check role requirements
  if (requiredRoles && requiredRoles.length > 0) {
    const hasRequiredRole = hasRole(requiredRoles);
    if (!hasRequiredRole) {
      if (fallback) return <>{fallback}</>;
      return <AccessDenied message="You don't have the required role to access this page." />;
    }
  }

  // Check permission requirements
  if (requiredPermissions && requiredPermissions.length > 0) {
    const hasRequiredPermissions = requireAll
      ? hasAllPermissions(requiredPermissions)
      : hasAnyPermission(requiredPermissions);
    
    if (!hasRequiredPermissions) {
      if (fallback) return <>{fallback}</>;
      return <AccessDenied message="You don't have the required permissions to access this page." />;
    }
  }

  return <>{children}</>;
};

interface AccessDeniedProps {
  message?: string;
}

const AccessDenied = ({ message }: AccessDeniedProps) => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="max-w-md w-full">
        <CardContent className="p-8 text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h2>
          <p className="text-gray-600 mb-6">
            {message || "You don't have permission to access this resource."}
          </p>
          
          {user && (
            <div className="bg-gray-50 rounded-lg p-4 mb-6 text-left">
              <div className="flex items-center gap-2 mb-2">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                <span className="text-sm font-medium text-gray-700">Your Current Access</span>
              </div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Role:</span>
                  <span className="font-medium text-gray-900 capitalize">{user.role}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Permissions:</span>
                  <span className="font-medium text-gray-900">{user.permissions?.length || 0} granted</span>
                </div>
              </div>
            </div>
          )}
          
          <Button 
            onClick={() => window.history.back()}
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
          >
            Go Back
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};
