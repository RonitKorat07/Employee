// Common Base URL for all backend APIs
export const BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'

// All backend API endpoints (only relative paths)
export const API_ENDPOINTS = {
  HEALTH: '/health',

  AUTH: {
    SIGNUP: '/auth/signup',
    LOGIN: '/auth/login',
    REFRESH: '/auth/refresh',
    LOGOUT: '/auth/logout',
  },

  HOLIDAYS: {
    LIST: '/holidays',
    CREATE: '/holidays',
    UPDATE: (id) => `/holidays/${id}`,
    DELETE: (id) => `/holidays/${id}`,
  },

  USERS: {
    LIST: '/users',
    PROFILE: '/users/profile',
    BIRTHDAYS: '/users/birthdays',
  },

  LEAVE_TYPES: {
    LIST: '/leave-types',
  },

  LEAVES: {
    APPLY: '/leaves',
    MY: '/leaves/my',
    ALL: '/leaves',
    BY_ID: (id) => `/leaves/${id}`,
    CANCEL: (id) => `/leaves/${id}/cancel`,
    APPROVE: (id) => `/leaves/${id}/approve`,
    REJECT: (id) => `/leaves/${id}/reject`,
    HR_CREATE: '/leaves/hr-create',
  },
}
