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
      className="flex flex-col overflow-hidden rounded-xl border border-[#252E3D] bg-[#141A24] lg:max-h-[calc(100vh-96px)]"
    >
      {/* Interactive Tab Bar */}
      <div
        role="tablist"
        aria-label="มุมมองผลลัพธ์"
        className="flex shrink-0 overflow-x-auto border-b border-[#252E3D] bg-[#10151E] px-2 pt-2 sm:px-4"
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
              className={`border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#DC4A38] ${
                isActive
                  ? 'border-[#DC4A38] text-[#EEF2F8]'
                  : 'border-transparent text-[#93A0B4] hover:text-[#E6ECF4]'
              }`}
            >
              {tab.label}
              {tab.id === 'explain' && (
                <>
                  {' '}
                  <span className="font-mono text-xs text-[#93A0B4] tabular-nums">
                    ({playbook.sections.length})
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* File Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#252E3D] px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#93A0B4]">
            <span className="truncate font-mono font-medium text-[#E6ECF4]">
              {playbook.filename}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{playbook.lines.length} บรรทัด</span>
            <span aria-hidden="true">·</span>
            {playbook.secretWarnings.length > 0 ? (
              <span className="inline-flex items-center gap-1 font-medium text-[#FBBF24]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>ตัดรหัสผ่านออกแล้ว</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-[#34D399]">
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
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#323E52] bg-[#1A2230] px-3 py-1.5 text-xs font-semibold text-[#E6ECF4] transition-colors hover:bg-[#232D3F] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC4A38]"
          >
            {copiedYaml ? (
              <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copiedYaml ? 'คัดลอกแล้ว' : 'คัดลอก YAML'}</span>
          </button>

          <button
            type="button"
            onClick={onDownloadPlaybook}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#3E4C63] bg-[#253042] px-3 py-1.5 text-xs font-semibold text-[#EEF2F8] transition-colors hover:bg-[#2F3D54] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC4A38]"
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
              <div className="border-t border-[#252E3D] bg-[#10161F] px-5 py-3.5 sm:px-6">
                <div className="flex items-start gap-2.5 text-xs text-[#B8C4D4]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
                  <div className="space-y-1">
                    {playbook.safetyNotices.map((notice) => (
                      <p key={notice.id} className="leading-relaxed">
                        <span className="font-semibold text-[#E6ECF4]">{notice.title}:</span>{' '}
                        {notice.detail}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Synchronized explanation list right under the YAML code */}
            <div className="border-t border-[#252E3D]">
              <div className="flex items-baseline justify-between gap-2 border-b border-[#202836] bg-[#10151E] px-5 py-3 sm:px-6">
                <h2 className="text-sm font-semibold text-[#EEF2F8]">
                  คำอธิบายทีละส่วน ({playbook.sections.length} ส่วน)
                </h2>
                {highlightRange && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSectionId(null);
                      setHighlightRange(null);
                    }}
                    className="text-xs font-medium text-[#93A0B4] hover:text-[#E6ECF4] whitespace-nowrap shrink-0"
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
