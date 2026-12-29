import { request } from '../api/client';
import type { NoticePage } from '../types/notification';
export const notificationService = {
  unread: () => request<number>('/notifications/unread'),
  list: (before?: number) =>
    request<NoticePage>('/notifications' + (before ? '?before=' + before : '')),
  read: (id?: number) =>
    request<void>(id ? '/notifications/' + id + '/read' : '/notifications/read-all', 'POST'),
};
