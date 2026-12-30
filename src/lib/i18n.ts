import { createContext, useContext, useEffect, useState } from 'react';

const plural = (n: number, one: string, few: string, many: string) => {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return one;
  return d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
};

const mailsRu = (n: number) => `${n} ${plural(n, 'письмо', 'письма', 'писем')}`;

const ru = {
  lang: 'ru' as 'ru' | 'en',
  locale: 'ru-RU',
  clear: 'Очистить',
  theme: 'Тема',
  themeLight: 'Дневная',
  themeSystem: 'Как в системе',
  themeDark: 'Ночная',
  dropActive: 'Отпустите файлы',
  drop: 'Перетащите письма .eml или .msg сюда',
  dropMore: 'Добавить письма: перетащите .eml, .msg или нажмите',
  chooseFiles: 'Выбрать файлы',
  dropHint: 'Можно несколько файлов сразу',
  heroTitle: 'Письма в виде чата',
  heroText: 'Соберите отдельные файлы .eml и .msg в понятную переписку и сохраните её в PDF.',
  privacy: 'Письма не покидают ваш браузер и не загружаются на сервер.',
  trySample: 'Посмотреть пример',
  benefits: [
    { title: 'Всё по порядку', text: 'Письма выстраиваются по датам: ваши справа, чужие слева.' },
    { title: 'Без лишнего', text: 'Цитаты и служебные ссылки скрыты, но открываются одним нажатием.' },
    { title: 'Находит цепочки', text: 'Письма из разных переписок можно разложить по отдельным чатам.' },
    { title: 'Бесплатно и без регистрации', text: 'Открытый исходный код под лицензией MIT.' },
  ],
  faqTitle: 'Частые вопросы',
  faq: [
    { q: 'Где взять файл .eml или .msg?', a: 'В Gmail откройте письмо, нажмите на три точки и выберите «Скачать сообщение». В Thunderbird используйте «Сохранить как». Классический Outlook для Windows сохраняет письма в .msg.' },
    { q: 'Отправляются ли мои письма на сервер?', a: 'Нет. Файлы читает сам браузер на вашем устройстве. После закрытия вкладки программа ничего не хранит, кроме выбранной темы оформления.' },
    { q: 'Как сохранить переписку в PDF?', a: 'Нажмите кнопку PDF и выберите «Сохранить как PDF». Чтобы убрать адрес сайта и дату по краям, отключите в этом окне колонтитулы.' },
    { q: 'Почему часть письма скрыта?', a: 'Программа убирает повторы: цитаты прошлых писем, подвалы и служебные ссылки. Нажмите на три точки внутри письма, чтобы увидеть их. В PDF скрытое не попадает.' },
    { q: 'Мои письма оказались слева. Что делать?', a: 'Выберите свой адрес в списке «Мои письма» над перепиской.' },
    { q: 'Есть ли ограничения?', a: 'До 100 писем одновременно, до 50 МБ на файл и до 100 МБ всего. Письма показываются как текст, без исходного оформления.' },
  ],
  sourceCode: 'Исходный код на GitHub',
  myMail: 'Мои письма:',
  parsing: 'Парсинг…',
  limitReached: (max: number) => `Достигнут лимит: ${max} писем. Удалите лишние.`,
  limitPartial: (n: number, total: number, max: number) => `Добавлено ${n} из ${total} (лимит ${max}).`,
  parseFailed: (names: string) => `Не удалось прочитать: ${names}.`,
  tooBig: (names: string, mb: number) => `Файл больше ${mb} МБ, пропущен: ${names}.`,
  totalTooBig: (names: string, mb: number) => `Общий размер писем больше ${mb} МБ, пропущены: ${names}.`,
  wrongType: (names: string) => `Подходят только .eml и .msg, пропущены: ${names}.`,
  datesMissing: (n: number) => `Без даты: ${mailsRu(n)}. Порядок может быть неверным.`,
  noDate: 'Дата не указана',
  noNew: 'Эти письма уже загружены.',
  mails: mailsRu,
  noSubject: 'Без темы',
  reply: 'Ответ',
  forward: 'Переслано',
  emptyBody: 'Текст письма не найден',
  remove: 'Удалить',
  collapse: 'Свернуть',
  expand: 'Развернуть',
  showHidden: 'Показать скрытое: цитаты, служебные ссылки',
  hideHidden: 'Скрыть',
  download: 'Скачать',
  orgTitle: 'Как разложить письма по чатам?',
  orgInfo: (mails: number, threads: number) =>
    `${mails} ${plural(mails, 'письмо', 'письма', 'писем')}, ${plural(threads, 'найдена', 'найдено', 'найдено')} ${threads} ${plural(threads, 'цепочка', 'цепочки', 'цепочек')}. Выберите готовый вариант или перенесите письма вручную.`,
  orgThreads: (n: number) => `По цепочкам (${n})`,
  orgOne: 'Всё в один чат',
  orgEach: 'Каждое отдельно',
  orgInto: 'Всё в чат:',
  orgChat: (n: number) => `Новый чат ${n}`,
  orgExisting: 'Существующий чат',
  orgNew: '+ Новый чат',
  orgMove: 'В какой чат поместить письмо',
  orgConfirm: 'Готово',
  cancel: 'Отмена',
};

export type Dict = typeof ru;

const en: Dict = {
  lang: 'en',
  locale: 'en-GB',
  clear: 'Clear',
  theme: 'Theme',
  themeLight: 'Light',
  themeSystem: 'Match system',
  themeDark: 'Dark',
  dropActive: 'Drop the files',
  drop: 'Drag .eml or .msg emails here',
  dropMore: 'Add emails: drag .eml or .msg files here, or click',
  chooseFiles: 'Choose files',
  dropHint: 'You can add several files at once',
  heroTitle: 'Read your emails as a chat',
  heroText: 'Turn separate .eml and .msg files into one clear conversation and save it as PDF.',
  privacy: 'Your emails never leave your browser and are not uploaded to a server.',
  trySample: 'See an example',
  benefits: [
    { title: 'Everything in order', text: 'Emails are sorted by date: yours on the right, others on the left.' },
    { title: 'No clutter', text: 'Quotes and service links are hidden, and one click shows them.' },
    { title: 'Finds threads for you', text: 'Emails from different conversations can go into separate chats.' },
    { title: 'Free, no account', text: 'Open source under the MIT license.' },
  ],
  faqTitle: 'Questions and answers',
  faq: [
    { q: 'How do I get an .eml or .msg file?', a: 'In Gmail, open the email, click the three dots and choose “Download message”. In Thunderbird, use “Save As”. Classic Outlook for Windows saves emails as .msg.' },
    { q: 'Are my emails sent to a server?', a: 'No. Your browser reads the files on your device. After you close the tab, the app keeps nothing except your theme choice.' },
    { q: 'How do I save the conversation as PDF?', a: 'Click PDF and choose “Save as PDF”. To remove the site address and date from the page edges, turn off headers and footers in that window.' },
    { q: 'Why is part of an email hidden?', a: 'The app removes repeats: quotes of earlier emails, footers and service links. Click the three dots inside the email to see them. Hidden parts are left out of the PDF.' },
    { q: 'My emails are on the left. What can I do?', a: 'Pick your address in the “My emails” list above the conversation.' },
    { q: 'Are there any limits?', a: 'Up to 100 emails at once, 50 MB per file and 100 MB in total. Emails are shown as text, without their original formatting.' },
  ],
  sourceCode: 'Source code on GitHub',
  myMail: 'My emails:',
  parsing: 'Parsing…',
  limitReached: max => `Limit reached: ${max} emails. Remove some first.`,
  limitPartial: (n, total, max) => `Added ${n} of ${total} (limit ${max}).`,
  parseFailed: names => `Could not read: ${names}.`,
  tooBig: (names, mb) => `Larger than ${mb} MB, skipped: ${names}.`,
  totalTooBig: (names, mb) => `Total size is over ${mb} MB, skipped: ${names}.`,
  wrongType: names => `Only .eml and .msg files work, skipped: ${names}.`,
  datesMissing: n => `No date in ${n} ${n === 1 ? 'email' : 'emails'}. The order may be wrong.`,
  noDate: 'No date',
  noNew: 'These emails are already loaded.',
  mails: n => `${n} ${n === 1 ? 'email' : 'emails'}`,
  noSubject: 'No subject',
  reply: 'Reply',
  forward: 'Forwarded',
  emptyBody: 'No text found in this email',
  remove: 'Remove',
  collapse: 'Collapse',
  expand: 'Expand',
  showHidden: 'Show hidden parts: quotes, service links',
  hideHidden: 'Hide',
  download: 'Download',
  orgTitle: 'How should these emails be sorted into chats?',
  orgInfo: (mails, threads) =>
    `${mails} ${mails === 1 ? 'email' : 'emails'}, ${threads} ${threads === 1 ? 'thread' : 'threads'} found. Pick an option or move emails yourself.`,
  orgThreads: n => `By thread (${n})`,
  orgOne: 'All in one chat',
  orgEach: 'Each separately',
  orgInto: 'All into chat:',
  orgChat: n => `New chat ${n}`,
  orgExisting: 'Existing chat',
  orgNew: '+ New chat',
  orgMove: 'Chat for this email',
  orgConfirm: 'Done',
  cancel: 'Cancel',
};

/** Русский, если основной язык системы/браузера русский, иначе английский */
export function detectDict(): Dict {
  const lang = (navigator.languages && navigator.languages[0]) || navigator.language || '';
  return /^ru\b/i.test(lang) ? ru : en;
}

export const I18nContext = createContext<Dict>(en);
export const useT = () => useContext(I18nContext);

/** null, пока язык не определён (на сервере он неизвестен) */
export function useDetectedDict(): Dict | null {
  const [dict, setDict] = useState<Dict | null>(null);
  useEffect(() => {
    const update = () => {
      const d = detectDict();
      document.documentElement.lang = d.lang;
      setDict(d);
    };
    update();
    window.addEventListener('languagechange', update);
    return () => window.removeEventListener('languagechange', update);
  }, []);
  return dict;
}
