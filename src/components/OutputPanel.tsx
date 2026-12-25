import {AlertTriangle, Check, Copy, Download, Info, ShieldCheck} from 'lucide-react';
import {useState} from 'react';
import type {ExplanationSection, GeneratedPlaybook} from '../lib/types';
import {DeployPagesPanel} from './DeployPagesPanel';
import {ExplanationList} from './ExplanationList';
import {RunGuidePanel} from './RunGuidePanel';
import type {OutputTab} from './TopBar';
import {YamlCodeView} from './YamlCodeView';

interface OutputPanelProps {
  playbook: GeneratedPlaybook;
  activeTab: OutputTab;
  onSelectTab: (tab: OutputTab) => void;
  onCopyText: (text: string) => Promise<boolean>;
  onDownloadPlaybook: () => void;
  onDownloadInventory: () => void;
}

const TABS: {id: OutputTab; label: string}[] = [
  {id: 'yaml', label: 'Playbook YAML'},
  {id: 'explain', label: 'คำอธิบายทีละส่วน'},
  {id: 'run', label: 'วิธีรัน & Inventory'},
  {id: 'deploy', label: 'GitHub Pages'},
];

export function OutputPanel({
  playbook,
  activeTab,
  onSelectTab,
  onCopyText,
  onDownloadPlaybook,
  onDownloadInventory,
}: OutputPanelProps) {
  const [copiedYaml, setCopiedYaml] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [highlightRange, setHighlightRange] = useState<{start: number; end: number} | null>(null);

  const handleCopyYaml = async () => {
    const ok = await onCopyText(playbook.yaml);
    if (ok) {
      setCopiedYaml(true);
      window.setTimeout(() => setCopiedYaml(false), 1800);
    }
  };

  const handleSelectSection = (section: ExplanationSection) => {
    setActiveSectionId(section.id);
    setHighlightRange({start: section.startLine, end: section.endLine});
    if (activeTab !== 'yaml') {
      onSelectTab('yaml');
    }
  };

  return (
    <section
      id="output-workspace"
      aria-label="ผลลัพธ์ Ansible Playbook และคำอธิบาย"
      className="flex flex-col overflow-hidden rounded-xl border border-[#E2E6EC] bg-white lg:max-h-[calc(100vh-96px)]"
    >
      {/* Interactive Tab Bar */}
      <div
        role="tablist"
        aria-label="มุมมองผลลัพธ์"
        className="flex shrink-0 overflow-x-auto border-b border-[#E2E6EC] bg-[#FBFCFD] px-2 pt-2 sm:px-4"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => onSelectTab(tab.id)}
              className={`border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C93B2B] ${
                isActive
                  ? 'border-[#C93B2B] text-[#18202C]'
                  : 'border-transparent text-[#526071] hover:text-[#18202C]'
              }`}
            >
              {tab.label}
              {tab.id === 'explain' && (
                <>
                  {' '}
                  <span className="font-mono text-xs text-[#526071] tabular-nums">
                    ({playbook.sections.length})
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* File Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E2E6EC] px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#526071]">
            <span className="truncate font-mono font-medium text-[#18202C]">
              {playbook.filename}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{playbook.lines.length} บรรทัด</span>
            <span aria-hidden="true">·</span>
            {playbook.secretWarnings.length > 0 ? (
              <span className="inline-flex items-center gap-1 font-medium text-[#B45309]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>ตัดรหัสผ่านออกแล้ว</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-[#0F766E]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>ไม่พบรหัสผ่านในไฟล์</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyYaml}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D5DBE3] bg-white px-3 py-1.5 text-xs font-semibold text-[#18202C] transition-colors hover:bg-[#F6F8FA] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C93B2B]"
          >
            {copiedYaml ? (
              <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copiedYaml ? 'คัดลอกแล้ว' : 'คัดลอก YAML'}</span>
          </button>

          <button
            type="button"
            onClick={onDownloadPlaybook}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#18202C] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#2C3748] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C93B2B]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ดาวน์โหลดไฟล์</span>
          </button>
        </div>
      </div>

      {/* Scrollable Tab Content */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {activeTab === 'yaml' && (
          <div>
            <YamlCodeView lines={playbook.lines} highlightRange={highlightRange} />

            {/* Safety notices right below code when applicable */}
            {playbook.safetyNotices.length > 0 && (
              <div className="border-t border-[#E2E6EC] bg-[#F8FAFC] px-5 py-3.5 sm:px-6">
                <div className="flex items-start gap-2.5 text-xs text-[#374151]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
                  <div className="space-y-1">
                    {playbook.safetyNotices.map((notice) => (
                      <p key={notice.id} className="leading-relaxed">
                        <span className="font-semibold text-[#18202C]">{notice.title}:</span>{' '}
                        {notice.detail}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Synchronized explanation list right under the YAML code */}
            <div className="border-t border-[#E2E6EC]">
              <div className="flex items-baseline justify-between gap-2 border-b border-[#EDF0F4] bg-[#FBFCFD] px-5 py-3 sm:px-6">
                <h2 className="text-sm font-semibold text-[#18202C]">
                  คำอธิบายทีละส่วน ({playbook.sections.length} ส่วน)
                </h2>
                {highlightRange && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSectionId(null);
                      setHighlightRange(null);
                    }}
                    className="text-xs font-medium text-[#526071] hover:text-[#18202C] whitespace-nowrap shrink-0"
                  >
                    ล้างไฮไลต์
                  </button>
                )}
              </div>
              <ExplanationList
                sections={playbook.sections}
                activeSectionId={activeSectionId}
                onSelectSection={handleSelectSection}
              />
            </div>
          </div>
        )}

        {activeTab === 'explain' && (
          <ExplanationList
            sections={playbook.sections}
            activeSectionId={activeSectionId}
            onSelectSection={handleSelectSection}
          />
        )}

        {activeTab === 'run' && (
          <RunGuidePanel
            playbook={playbook}
            onCopyText={onCopyText}
            onDownloadInventory={onDownloadInventory}
          />
        )}

        {activeTab === 'deploy' && <DeployPagesPanel onCopyText={onCopyText} />}
      </div>
    </section>
  );
}
