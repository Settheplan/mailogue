# Mailogue

**EML & MSG chat viewer** · [Try it online](https://mailogue.vercel.app)

![Mailogue shows separate emails as a chat](public/social-preview.png)

Turn `.eml` and `.msg` files into a readable, chronological chat and save it as PDF. Everything runs in your browser: files are never uploaded.

- Detects email threads and lets you sort emails into one or several chats
- Hides quoted replies, footers and service links (one click shows them)
- Light, dark and system themes
- English and Russian, chosen by the system language
- Your emails on the right, others on the left
- Attachments, Cyrillic encodings, up to 100 emails at once

## Run

```bash
npm ci
npm run dev      # http://localhost:3000
```

Production: `npm run build` creates a static site in `out/`. Any static hosting works. To check it locally: `cd out && python3 -m http.server 8080`.

## PDF

Click **PDF** and choose "Save as PDF". To remove the date and address from the page edges, turn off "Headers and footers" in the print dialog.

## Before you publish

Put your repository address in `src/lib/config.ts` (`GITHUB_URL`) to show the source code link on the home page.

## Limits

Emails are shown as text. An Outlook `.msg` email that stores its text only as RTF opens without the text.

## Tests

`npm test` checks email parsing, clean-up and threading. No extra packages needed.

## Test data

`node generate-test-emls.js` creates 150 sample emails in `test-emls/` (not stored in git).

## License

[MIT](LICENSE)

---

## По-русски

Показывает письма `.eml` и `.msg` в виде чата по порядку дат и сохраняет переписку в PDF. Всё работает в браузере, файлы никуда не отправляются.

Запуск: `npm ci`, затем `npm run dev` и откройте http://localhost:3000.

Письма из разных цепочек программа предложит разложить по чатам. Скрытые цитаты и служебные ссылки открываются кнопкой `•••`.
