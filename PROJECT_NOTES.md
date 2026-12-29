# Mailogue — Context

## Стек
- Next.js 13 (App Router), TypeScript, Tailwind CSS v3.4
- Node 16 (nvm), glibc 2.27 (Ubuntu 18.04)
- react-dropzone
- Парсинг EML 100% client-side (свой parser.ts, без mailparser/emailjs)
- Vercel Hobby (бесплатно, донаты разрешены)

## Структура
src/
├── app/page.tsx            — главная: uploader + conversations + dialog
├── app/layout.tsx
├── app/globals.css         — @tailwind + @media print
├── components/FileUploader.tsx  — drag&drop, compact mode, no-print
├── components/ChatWindow.tsx    — пузыри, onRemove, сворачивание, вложения
├── components/ThreadOrganizer.tsx — распределение писем по чатам
├── components/ThemeToggle.tsx   — день / как в системе / ночь
├── components/Landing.tsx      — главная без писем: заголовок, загрузка, преимущества, FAQ
├── components/Icon.tsx         — единый набор SVG-иконок (эмодзи не используем)
├── lib/parser.ts           — parseEmailFile: .eml (MIME, кодировки, вложения), выбор формата
├── lib/msg-parser.ts, cfb.ts — формат Outlook .msg и его контейнер, без зависимостей
├── lib/owner.ts            — чьи письма показывать справа
├── lib/sample.ts           — вымышленная переписка для «Посмотреть пример»
├── lib/config.ts           — APP_NAME, GITHUB_URL (пусто = ссылка скрыта)
├── app/icon.svg, components/Logo.tsx — значок (рисунок общий, менять в обоих)
├── lib/clean-body.ts       — отделяет текст от цитат, подвалов и служебных ссылок
├── lib/threads.ts          — sameThread, groupByThread, matchConversation
├── lib/conversations.ts    — buildConversation, addMessages, extractEmails
├── lib/theme.ts, theme-script.ts — тема; скрипт до первой отрисовки
├── lib/i18n.ts             — словари ru/en, определение языка
├── lib/utils.ts            — formatDate, formatTime, getInitials, stripHtml, formatFileSize
└── types/index.ts          — Message (messageId, isForward, headers{references,inReplyTo,to}), User, Attachment, Conversation

## Ключевые решения

### Архитектура
- Плоская хронология внутри Conversation (sorted by date asc)
- Цепочка (sameThread): общие Message-ID/References/In-Reply-To ЛИБО одинаковая тема
  (без Re:/Fwd:/[тег]/ITT-123) + минимум 2 общих адреса (From, To, Cc, Reply-To)
- Одна цепочка при первой загрузке → чат сразу; несколько → ThreadOrganizer
- Продолжение открытой цепочки добавляется само; новая цепочка → ThreadOrganizer
- extractEmails: "Name <email>" → "email" (lowercase)
- participants пересчитываются при removeMessage (по оставшимся письмам)
- Дедупликация по messageId (fallback: from|date|subject)
- lockRef + setTimeout(500ms) — защита от double-fire react-dropzone
- Лимиты: 100 писем, 50 МБ на файл, 100 МБ всего (page.tsx). На 100 МБ вложение не скачивается, на 200 МБ падает вкладка
- Письмо без даты: dateMissing, показывается «Дата не указана» и предупреждение

### UI
- Тема: light / system / dark, по умолчанию system; выбор в localStorage ('theme')
- На время печати класс dark снимается (PDF всегда светлый)
- Язык: navigator.languages[0] = ru → русский, иначе английский. Все строки — в lib/i18n.ts
- Скрытая часть письма (hiddenText) открывается кнопкой •••, в PDF не попадает
- Sticky header (sticky top-0 z-50)
- Sticky FileUploader (sticky top-[60px] z-40, no-print)
- Свои письма справа: владелец = самый частый Delivered-To, иначе самый частый участник;
  можно выбрать вручную в списке «Мои письма»
- Тема над письмом — только если отличается от заголовка чата (normalizeSubject)
- Пузырь: --bubble (день) и --bubble-dark (ночь), класс .bubble в globals.css
- Кнопки «удалить» и «свернуть» 32×32 рядом с пузырём, в PDF не попадают
- Сворачивание: line-clamp-2, порог 80 символов (isLong)
- Вложения: иконка по MIME, размер, скачивание (data: URI)
- Счётчик писем в header: {totalMessages}/100
- Разделитель: border-t-[3px] border-gray-400, бейдж left-2 (не по центру), uppercase, ↔ text-lg
- Разделитель — ВСЕГДА (включая первую цепочку), break-inside-avoid

### Parser (parser.ts, clean-body.ts)
- Файл читается побайтно (бинарная строка), текст декодируется по charset части,
  затем fallback: utf-8 → windows-1251. Вложения байт в байт
- QP без указанной кодировки: только при мягких переносах или =D0=9F (не при ?id=12)
- RFC 2047 (заголовки) и RFC 2231 (filename*0*=) поддерживаются
- Встроенные картинки < 2 КБ с Content-ID считаются иконками и не показываются
- cleanBody ничего не удаляет: убранное лежит в hidden
- Подвал Jira узнаётся по ссылке /servicedesk/customer/portal/...token=, не по языку
- .msg определяется по сигнатуре файла, а не по расширению. Если в письме есть только RTF,
  текст не показывается (сообщение «Текст письма не найден»)
- fixMojibake — для UTF-8, сохранённого дважды

### PDF
- window.print() + @media print
- print-color-adjust: exact (сохраняет цвета пузырей/аватаров)
- Короткое письмо не режется (break-inside-avoid), длиннее ~25 строк делится (print-split)
- .no-print: FileUploader, кнопки, ✕, ▾/▸, время, диалог
- @page { margin: 10mm }
- localhost:3000 убирается через галочку "Заголовки и колонтитулы" в диалоге печати

### TypeScript
- tsconfig: target es5, paths @/* → ./src/*
- Map.forEach вместо for...of (es5 compat)
- \w в JS не матчит кириллицу — использовать [а-яА-Яa-zA-Z]+

## Известные проблемы
- fixMojibake не покрывает все случаи (зависит от почтового клиента)
- Если EML без Message-ID — дедупликация по from|date|subject
- react-dropzone может fire onDrop дважды (защита: lockRef 500ms)
- localhost:3000 в PDF — только через галочку в диалоге печати

## TODO / P2
- Превью картинок из вложений (inline)
- Поиск по сообщениям
- Экспорт в .html
- Timeline.tsx
- Улучшение визуала (шрифт, расположение)
- Vercel деплой
- Генератор тестовых .eml (generate-test-emls.js, 150 файлов; папка test-emls не хранится в git)

### Публикация
- next.config.js: output export → статический сайт в out/, next start не используется

### Тесты
- npm test → tests/run.js (без библиотек, .ts подключает tests/load-ts.js)
- tests/fixtures/outlook.msg — вымышленное письмо; настоящие письма в тесты не добавлять
