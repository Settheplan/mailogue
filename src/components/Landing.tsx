'use client';

import FileUploader from '@/components/FileUploader';
import Icon from '@/components/Icon';
import { GITHUB_URL } from '@/lib/config';
import { useT } from '@/lib/i18n';

interface Props {
  onFiles: (files: File[], rejected: string[]) => void;
  onSample: () => void;
}

export default function Landing({ onFiles, onSample }: Props) {
  const t = useT();
  return (
    <div className="max-w-3xl mx-auto px-4 pt-10 pb-12 text-gray-700 dark:text-gray-300">
      <section className="text-center">
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white">{t.heroTitle}</h1>
        <p className="mt-3 text-lg">{t.heroText}</p>
        <div className="mt-8">
          <FileUploader onFiles={onFiles} />
        </div>
        <p className="mt-3 flex items-center justify-center gap-2 text-sm">
          <Icon name="lock" className="w-4 h-4 text-green-700 dark:text-green-400" />
          {t.privacy}
        </p>
        <button
          onClick={onSample}
          className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-blue-600 dark:border-blue-400 text-blue-700 dark:text-blue-300 font-medium hover:bg-blue-50 dark:hover:bg-blue-950 transition"
        >
          <Icon name="play" />
          {t.trySample}
        </button>
      </section>

      <ul className="mt-12 grid sm:grid-cols-2 gap-x-8 gap-y-5">
        {t.benefits.map(b => (
          <li key={b.title} className="flex gap-3">
            <Icon name="check" className="w-5 h-5 mt-0.5 text-blue-600 dark:text-blue-400" />
            <div>
              <h2 className="font-semibold text-gray-900 dark:text-white">{b.title}</h2>
              <p className="text-sm mt-0.5">{b.text}</p>
            </div>
          </li>
        ))}
      </ul>

      <section className="mt-12">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t.faqTitle}</h2>
        <div className="mt-3 divide-y divide-gray-200 dark:divide-gray-700 border-y border-gray-200 dark:border-gray-700">
          {t.faq.map(f => (
            <details key={f.q} className="py-3">
              <summary className="cursor-pointer font-medium text-gray-900 dark:text-gray-100">{f.q}</summary>
              <p className="mt-2 text-sm">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {GITHUB_URL && (
        <p className="mt-8 text-center text-sm">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-blue-700 dark:text-blue-300 underline"
          >
            <Icon name="code" />
            {t.sourceCode}
          </a>
        </p>
      )}
    </div>
  );
}
