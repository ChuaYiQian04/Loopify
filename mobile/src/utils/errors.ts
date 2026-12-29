import { isAxiosError } from 'axios';
import { base } from '../api/client';
export function problem(e: unknown) {
  if (!base) return 'Set LOOPIFY_API_URL to connect to Loopify.';
  if (isAxiosError(e)) {
    switch (e.response?.status) {
      case 400:
        return 'Check the information you entered.';
      case 401:
        return 'Please log in again.';
      case 403:
        return 'This action is unavailable for your account.';
      case 404:
      case 409:
        return 'This item has changed. Refresh and try again.';
      case 429:
        return 'Please wait a moment before trying again.';
      case 503:
        return 'This service is temporarily unavailable.';
      case undefined:
        return 'Cannot reach Loopify. Check your connection and try again.';
    }
  }
  return 'Something went wrong. Please try again.';
}
export function stale(e: unknown) {
  return isAxiosError(e) && (e.response?.status === 409 || e.response?.status === 404);
}
export function accountError(e: unknown) {
  if (isAxiosError(e)) {
    if (e.response?.status === 413) return 'Choose a photo smaller than 5 MB.';
    if (e.response?.status === 400 && typeof e.response.data?.message === 'string')
      return e.response.data.message;
  }
  return problem(e);
}
