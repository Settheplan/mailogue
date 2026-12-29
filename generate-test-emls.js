const fs = require('fs');
const path = require('path');

const names = ['Alex Sample', 'Nora Example', 'Victor Demo', 'Maria Test', 'Peter Mock', 'Anna Fiction', 'Bob Placeholder'];
const domains = ['example.com', 'example.org', 'example.net', 'mail.example'];
const subjects = ['Question about studies', 'Re: Follow-up', 'Meeting next week', 'Documents attached', 'Curriculum update', 'Re: Academic standing', 'New program info'];

const bodies = [
  'Hello,\n\nCould you please clarify the following:\n\n• Is it still possible to complete the program after such a break?\n• Is my previous academic progress still valid?\n\nBest regards',
  'Hi,\n\nThanks for your email. I will check with the dean\'s office and get back to you by Friday.\n\nRegards',
  'Hello again,\n\nI have attached the matching table. Please review and let me know if anything needs to be corrected.\n\nBest\nNora',
  'Hi,\n\nJust following up on my previous email. Did you get a chance to look at the documents?\n\nThanks',
  'Dear student,\n\nPlease find attached the current curriculum for the Computer Science program. Compare your completed courses and send back the matching table.\n\nBest regards,\nNora Example',
];

function makeEml(from, to, subject, body, date, messageId) {
  return `MIME-Version: 1.0
Date: ${date}
From: ${from}
To: ${to}
Subject: ${subject}
Message-ID: <${messageId}>
Content-Type: text/plain; charset="UTF-8"

${body}
`;
}

const outDir = path.join(__dirname, 'test-emls');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

const count = 150;
for (let i = 0; i < count; i++) {
  const fromIdx = i % names.length;
  const toIdx = (i + 1) % names.length;
  const from = `${names[fromIdx]} <${names[fromIdx].toLowerCase().replace(' ', '.')}@${domains[fromIdx % domains.length]}>`;
  const to = `${names[toIdx]} <${names[toIdx].toLowerCase().replace(' ', '.')}@${domains[toIdx % domains.length]}>`;
  const subject = subjects[i % subjects.length];
  const body = bodies[i % bodies.length];
  const day = 1 + (i % 28);
  const month = 10 + Math.floor(i / 28); // Oct, Nov, Dec
  const hour = 8 + (i % 12);
  const min = (i * 7) % 60;
  const date = `${String(day).padStart(2, '0')} ${['Oct','Nov','Dec'][month - 10]} 2026 ${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}:00 +0200`;
  const msgId = `test-${i}@example.com`;

  fs.writeFileSync(path.join(outDir, `test_${String(i).padStart(3, '0')}.eml`), makeEml(from, to, subject, body, date, msgId));
}

console.log(`Создано ${count} файлов в ${outDir}/`);
