import { User } from "@shared/schema";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: string;
  organization: string;
}

export interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export const hasRole = (user: AuthUser | null, roles: string[]): boolean => {
  return user ? roles.includes(user.role) : false;
};

export const canManageUsers = (user: AuthUser | null): boolean => {
  return hasRole(user, ["super_admin", "admin"]);
};

export const canAddContent = (user: AuthUser | null): boolean => {
  return hasRole(user, ["super_admin", "contributor", "admin"]);
};

export const canViewAuditLog = (user: AuthUser | null): boolean => {
  return hasRole(user, ["super_admin", "admin", "auditor"]);
};

export const canViewGames = (user: AuthUser | null): boolean => {
  return hasRole(user, ["super_admin", "viewer", "contributor", "admin"]);
};
