import { isAxiosError } from 'axios';
import { problem } from './api';
export function validPhone(value: string) {
  return /^[+]?[0-9 ()-]+$/.test(value.trim()) && /^\d{7,15}$/.test(value.replace(/\D/g, ''));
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
