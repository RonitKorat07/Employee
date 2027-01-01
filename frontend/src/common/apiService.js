import { API_ENDPOINTS, BASE_URL } from './apiEndpoints.js'
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from './authStorage.js'

// Common headers for every API call (change once here for whole project)
const getHeaders = () => {
  const token = getAccessToken()
  const headers = {
    'Content-Type': 'application/json',
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  return headers
}

// Refresh expired access token using saved refreshToken
const refreshAccessToken = async () => {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return false

  const res = await fetch(`${BASE_URL}${API_ENDPOINTS.AUTH.REFRESH}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })

  if (!res.ok) {
    clearTokens()
    return false
  }

  const data = await res.json()
  saveTokens(data.accessToken, data.refreshToken)
  return true
}

// Common fetch function (change error/response handling once here)
const apiCall = async (endpoint, method, body, retry = true) => {
  const options = {
    method,
    headers: getHeaders(),
  }

  if (body) {
    options.body = JSON.stringify(body)
  }

  const res = await fetch(`${BASE_URL}${endpoint}`, options)
  const data = await res.json()

  // Auto refresh access token once when expired
  if (
    res.status === 401 &&
    data.code === 'TOKEN_EXPIRED' &&
    retry &&
    endpoint !== API_ENDPOINTS.AUTH.REFRESH
  ) {
    const refreshed = await refreshAccessToken()
    if (refreshed) {
      return apiCall(endpoint, method, body, false)
    }
  }

  if (!res.ok) {
    throw new Error(data.message || 'Something went wrong')
  }

  return data
}

// Simple common methods to use in any page
export const getData = (endpoint) => apiCall(endpoint, 'GET')
export const postData = (endpoint, body) => apiCall(endpoint, 'POST', body)
export const putData = (endpoint, body) => apiCall(endpoint, 'PUT', body)
export const patchData = (endpoint, body) => apiCall(endpoint, 'PATCH', body)
export const deleteData = (endpoint) => apiCall(endpoint, 'DELETE')
