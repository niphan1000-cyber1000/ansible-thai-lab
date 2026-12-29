import { DayNightSwitch } from './DayNightSwitch';
import {Download} from 'lucide-react';

export type OutputTab = 'yaml' | 'explain' | 'run' | 'deploy';

interface TopBarProps {
  activeTab: OutputTab;
  onSelectTab: (tab: OutputTab) => void;
  onDownload: () => void;
  filename: string;
}

const NAV_ITEMS: {id: OutputTab; label: string}[] = [
  {id: 'yaml', label: 'สร้าง Playbook'},
  {id: 'explain', label: 'คำอธิบาย'},
  {id: 'run', label: 'วิธีรัน'},
  {id: 'deploy', label: 'GitHub Pages'},
];

export function TopBar({activeTab, onSelectTab, onDownload, filename}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#252E3D] bg-[#141A24]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6 lg:px-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('yaml');
            window.scrollTo({top: 0, behavior: 'smooth'});
          }}
          className="text-lg font-bold tracking-tight text-[#EEF2F8] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC4A38]"
        >
          Ansible Thai Lab
        </a>

        <nav
          aria-label="เมนูหลัก"
          className="hidden items-center gap-6 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  const outputEl = document.getElementById('output-workspace');
                  if (outputEl && window.innerWidth < 1024) {
                    outputEl.scrollIntoView({behavior: 'smooth', block: 'start'});
                  }
                }}
                className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#DC4A38] ${
                  isActive
                    ? 'border-[#DC4A38] text-[#EEF2F8]'
                    : 'border-transparent text-[#93A0B4] hover:text-[#E6ECF4]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <DayNightSwitch />
          <button
          type="button"
          onClick={onDownload}
          aria-label={`ดาวน์โหลดไฟล์ ${filename}`}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#DC4A38] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#E55B49] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC4A38]"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>ดาวน์โหลด .yml</span>
        </button>
        </div>
      </div>
    </header>
  );
}
