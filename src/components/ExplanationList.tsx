import {ArrowUpRight} from 'lucide-react';
import type {ExplanationSection} from '../lib/types';

interface ExplanationListProps {
  sections: ExplanationSection[];
  activeSectionId: string | null;
  onSelectSection: (section: ExplanationSection) => void;
  showJumpLabel?: boolean;
}

export function ExplanationList({
  sections,
  activeSectionId,
  onSelectSection,
  showJumpLabel = true,
}: ExplanationListProps) {
  return (
    <div className="divide-y divide-[#202836]">
      {sections.map((section) => {
        const isActive = activeSectionId === section.id;
        const formattedOrder = String(section.order).padStart(2, '0');
        const lineText =
          section.startLine === section.endLine
            ? `บรรทัด ${section.startLine}`
            : `บรรทัด ${section.startLine}–${section.endLine}`;

        return (
          <article
            key={section.id}
            className={`px-5 py-4 transition-colors sm:px-6 ${
              isActive ? 'bg-[#261715]' : 'bg-[#141A24]'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#93A0B4] tabular-nums">
                  <span className="font-mono font-semibold text-[#EE7161]">
                    {formattedOrder}.
                  </span>
                  <span className="font-mono text-[#C5CEDB]">{section.moduleName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lineText}</span>
                </div>
                <h3 className="mt-1 text-sm font-semibold text-[#EEF2F8]">
                  {section.title}
                </h3>
              </div>

              {showJumpLabel && (
                <button
                  type="button"
                  onClick={() => onSelectSection(section)}
                  aria-label={`ดูโค้ด${section.title} ที่${lineText}`}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#9AA7B8] transition-colors hover:bg-[#1F2838] hover:text-[#EEF2F8] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC4A38]"
                >
                  <span>ไฮไลต์โค้ด</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <p className="mt-2 text-sm leading-relaxed text-[#CBD5E3]">
              {section.summary}
            </p>

            <dl className="mt-2.5 grid grid-cols-1 gap-2 text-xs leading-relaxed text-[#9AA7B8] sm:grid-cols-2 sm:gap-4">
              <div>
                <dt className="font-semibold text-[#D6DFEA]">ทำไมต้องทำแบบนี้</dt>
                <dd className="mt-0.5">{section.whyItMatters}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[#D6DFEA]">คำแนะนำสำหรับมือใหม่</dt>
                <dd className="mt-0.5">{section.beginnerTip}</dd>
              </div>
            </dl>
          </article>
        );
      })}
    </div>
  );
}
