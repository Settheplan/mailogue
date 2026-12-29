export interface User {
  name: string;
  email: string;
  color: string; // Цвет пузыря сообщения
}

export interface Attachment {
  filename: string;
  mimeType: string;
  content: string; // Base64
}

export interface MessageHeaders {
  references?: string;
  inReplyTo?: string;
  to?: string;
  cc?: string;
  replyTo?: string;
}

export interface Message {
  id: string;
  messageId: string;
  sender: User;
  timestamp: Date;
  /** В письме нет понятной даты: timestamp — время загрузки, показывать его нельзя */
  dateMissing: boolean;
  /** Размер исходного файла в байтах */
  size: number;
  subject: string;
  /** Основной текст без цитат, служебных ссылок и подвалов */
  body: string;
  /** То, что убрано из body: показывается по кнопке «•••» */
  hiddenText: string;
  attachments: Attachment[];
  isReply: boolean;
  isForward: boolean;
  headers?: MessageHeaders;
  /** Владелец ящика, если он указан в письме */
  deliveredTo?: string;
}

export interface Conversation {
  id: string;
  participants: string[]; // email-адреса участников
  messages: Message[];
}
