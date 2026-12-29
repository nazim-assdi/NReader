import { FileSpreadsheet, FileText, FileType2 } from 'lucide-react';
import type { DocumentCategory, SupportedExtension } from '../types/document';

interface FileTypeIconProps {
  category: DocumentCategory;
  extension?: SupportedExtension;
  size?: 'sm' | 'md' | 'lg';
}

export function FileTypeIcon({ category, extension, size = 'md' }: FileTypeIconProps) {
  const containerClass =
    size === 'sm'
      ? 'w-9 h-9 rounded-lg'
      : size === 'lg'
        ? 'w-12 h-12 rounded-xl'
        : 'w-10 h-10 rounded-xl';

  const iconClass = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5';

  if (category === 'pdf') {
    return (
      <div
        className={`${containerClass} shrink-0 flex flex-col items-center justify-center bg-[#FEF3F2] text-[#B42318] border border-[#FECDCA]/70`}
        aria-hidden="true"
      >
        <FileType2 className={iconClass} strokeWidth={1.85} />
      </div>
    );
  }

  if (category === 'spreadsheet') {
    return (
      <div
        className={`${containerClass} shrink-0 flex flex-col items-center justify-center bg-[#ECFDF3] text-[#0E6E3A] border border-[#ABEFC6]/70`}
        aria-hidden="true"
      >
        <FileSpreadsheet className={iconClass} strokeWidth={1.85} />
      </div>
    );
  }

  const label = extension === 'md' ? 'MD' : extension === 'txt' ? 'TXT' : null;
  return (
    <div
      className={`${containerClass} shrink-0 flex flex-col items-center justify-center bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]/70`}
      aria-hidden="true"
    >
      {label && size === 'lg' ? (
        <span className="font-mono text-[11px] font-medium tracking-tight">{label}</span>
      ) : (
        <FileText className={iconClass} strokeWidth={1.85} />
      )}
    </div>
  );
}
