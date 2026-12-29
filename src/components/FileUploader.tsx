'use client';

import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useT } from '@/lib/i18n';
import Icon from '@/components/Icon';

interface Props {
  /** rejected — имена файлов неподходящего формата */
  onFiles: (files: File[], rejected: string[]) => void;
  compact?: boolean;
}

export default function FileUploader({ onFiles, compact }: Props) {
  const t = useT();
  const onDrop = useCallback(
    (accepted: File[], rejections: { file: File }[]) => {
      if (accepted.length || rejections.length) onFiles(accepted, rejections.map(r => r.file.name));
    },
    [onFiles]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'message/rfc822': ['.eml'], 'application/vnd.ms-outlook': ['.msg'] },
    multiple: true,
  });

  return (
    <div
      {...getRootProps()}
      className={`
        no-print flex items-center justify-center text-center
        border-2 border-dashed rounded-2xl
        transition-all cursor-pointer
        ${compact ? 'gap-3 px-6 py-3' : 'flex-col gap-3 px-6 py-10'}
        ${isDragActive ? 'border-blue-500 bg-blue-50 dark:bg-blue-950' : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 hover:border-blue-400'}
      `}
    >
      <input {...getInputProps()} />
      <Icon name="upload" className={compact ? 'w-5 h-5 text-gray-500 dark:text-gray-400' : 'w-10 h-10 text-blue-600 dark:text-blue-400'} />
      <p className={compact ? 'text-sm text-gray-600 dark:text-gray-300' : 'text-lg font-medium text-gray-800 dark:text-gray-100'}>
        {isDragActive ? t.dropActive : compact ? t.dropMore : t.drop}
      </p>
      {!compact && (
        <>
          {/* Клик обрабатывает вся зона, поэтому это span, а не вложенная кнопка */}
          <span className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold transition">
            {t.chooseFiles}
          </span>
          <p className="text-sm text-gray-600 dark:text-gray-400">{t.dropHint}</p>
        </>
      )}
    </div>
  );
}
