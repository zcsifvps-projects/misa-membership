import { Permission, RolePermissions, UserRole } from '@/types';

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  // Finance sees only the Payments tab, notifications and its own profile. The server enforces this; these
  // permissions only decide what the menu shows.
  finance: ['settings:read'],
  admin: [
    // User Management
    'users:read',
    'users:create',
    'users:update',
    'users:delete',
    'users:approve',
    // Member Management
    'members:read',
    'members:create',
    'members:update',
    'members:delete',
    'members:approve',
    // Subscription Management
    'subscriptions:read',
    'subscriptions:create',
    'subscriptions:update',
    'subscriptions:delete',
    'subscriptions:upgrade',
    // Analytics & Reports
    'analytics:read',
    'analytics:export',
    'reports:read',
    'reports:generate',
    // System Management
    'system:read',
    'system:update',
    'system:backup',
    'system:restore',
    'system:monitor',
    // Audit & Logs
    'audit:read',
    'audit:export',
    'logs:read',
    // Settings
    'settings:read',
    'settings:update',
    'settings:manage',
  ],
  member: [
    // User Management (limited)
    'users:read',
    // Member Management (limited)
    'members:read',
    // Subscription Management
    'subscriptions:read',
    'subscriptions:upgrade',
    // Analytics & Reports (limited)
    'analytics:read',
    // System Management (limited)
    'system:read',
    // Settings (limited)
    'settings:read',
    'settings:update',
  ],
  guest: [
    // Very limited access
    'users:read',
    'members:read',
    'subscriptions:read',
  ],
};

export const PERMISSION_DESCRIPTIONS: Record<Permission, string> = {
  // User Management
  'users:read': 'View user information',
  'users:create': 'Create new users',
  'users:update': 'Update user information',
  'users:delete': 'Delete users',
  'users:approve': 'Approve user registrations',
  // Member Management
  'members:read': 'View member information',
  'members:create': 'Create new members',
  'members:update': 'Update member information',
  'members:delete': 'Delete members',
  'members:approve': 'Approve member applications',
  // Subscription Management
  'subscriptions:read': 'View subscription information',
  'subscriptions:create': 'Create subscriptions',
  'subscriptions:update': 'Update subscription details',
  'subscriptions:delete': 'Cancel subscriptions',
  'subscriptions:upgrade': 'Upgrade subscription plans',
  // Analytics & Reports
  'analytics:read': 'View analytics data',
  'analytics:export': 'Export analytics data',
  'reports:read': 'View reports',
  'reports:generate': 'Generate new reports',
  // System Management
  'system:read': 'View system information',
  'system:update': 'Update system settings',
  'system:backup': 'Create system backups',
  'system:restore': 'Restore from backups',
  'system:monitor': 'Monitor system performance',
  // Audit & Logs
  'audit:read': 'View audit logs',
  'audit:export': 'Export audit logs',
  'logs:read': 'View system logs',
  'logs:generate': 'Generate system log reports',
  // Settings
  'settings:read': 'View settings',
  'settings:update': 'Update settings',
  'settings:manage': 'Manage all settings',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  admin: 'Full system access with all permissions',
  member: 'Standard member access with limited permissions',
  guest: 'Read-only access with minimal permissions',
  finance: 'Records and confirms payments; sees only Payments, notifications and their own profile',
};

export const getPermissionsForRole = (role: UserRole): Permission[] => {
  return ROLE_PERMISSIONS[role] || [];
};

export const hasPermission = (
  userPermissions: Permission[] | undefined,
  requiredPermission: Permission
): boolean => {
  if (!userPermissions) return false;
  return userPermissions.includes(requiredPermission);
};

export const hasAnyPermission = (
  userPermissions: Permission[] | undefined,
  requiredPermissions: Permission[]
): boolean => {
  if (!userPermissions) return false;
  return requiredPermissions.some(permission => userPermissions.includes(permission));
};

export const hasAllPermissions = (
  userPermissions: Permission[] | undefined,
  requiredPermissions: Permission[]
): boolean => {
  if (!userPermissions) return false;
  return requiredPermissions.every(permission => userPermissions.includes(permission));
};