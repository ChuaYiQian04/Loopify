export type Notice = {
  id: number;
  title: string;
  body: string;
  destination: string | null;
  target: number | null;
  createdAt: string;
  readAt: string | null;
};
export type NoticePage = { items: Notice[]; more: boolean; unread: number };
