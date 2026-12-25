/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useCallback, useEffect, useMemo, useState} from 'react';
import {ConfigPanel} from './components/ConfigPanel';
import {OutputPanel} from './components/OutputPanel';
import {TopBar, type OutputTab} from './components/TopBar';
import {DEFAULT_PLAYBOOK_CONFIG, generatePlaybook} from './lib/playbookGenerator';
import type {PlaybookConfig} from './lib/types';

const STORAGE_KEY = 'ansible-thai-lab-config-v1';

function loadInitialConfig(): PlaybookConfig {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return DEFAULT_PLAYBOOK_CONFIG;
    const parsed = JSON.parse(saved) as Partial<PlaybookConfig>;
    return {
      ...DEFAULT_PLAYBOOK_CONFIG,
      ...parsed,
      nginx: {...DEFAULT_PLAYBOOK_CONFIG.nginx, ...parsed.nginx},
      docker: {...DEFAULT_PLAYBOOK_CONFIG.docker, ...parsed.docker},
      user: {...DEFAULT_PLAYBOOK_CONFIG.user, ...parsed.user},
      firewall: {...DEFAULT_PLAYBOOK_CONFIG.firewall, ...parsed.firewall},
      selectedTasks: Array.isArray(parsed.selectedTasks)
        ? parsed.selectedTasks
        : DEFAULT_PLAYBOOK_CONFIG.selectedTasks,
    };
  } catch {
    return DEFAULT_PLAYBOOK_CONFIG;
  }
}

function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 500);
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function App() {
  const [config, setConfig] = useState<PlaybookConfig>(() => loadInitialConfig());
  const [activeTab, setActiveTab] = useState<OutputTab>('yaml');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  const playbook = useMemo(() => generatePlaybook(config), [config]);

  const handleDownloadPlaybook = useCallback(() => {
    downloadTextFile(playbook.filename, playbook.yaml, 'text/yaml;charset=utf-8');
  }, [playbook.filename, playbook.yaml]);

  const handleDownloadInventory = useCallback(() => {
    downloadTextFile('inventory.ini', `${playbook.inventoryTemplate}\n`, 'text/plain;charset=utf-8');
  }, [playbook.inventoryTemplate]);

  const handleReset = useCallback(() => {
    setConfig(DEFAULT_PLAYBOOK_CONFIG);
  }, []);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#0D1117] text-[#E6ECF4]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onDownload={handleDownloadPlaybook}
        filename={playbook.filename}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Focused Editorial Header */}
        <div className="mb-6 max-w-3xl sm:mb-8">
          <p className="text-xs font-medium tracking-[0.01em] text-[#93A0B4]">
            Ubuntu · Rocky Linux · Static GitHub Pages · ไม่ใช้เซิร์ฟเวอร์หรือ API key
          </p>
          <h1
            className="mt-1.5 text-2xl font-bold leading-tight tracking-tight text-[#EEF2F8] sm:text-3xl"
            style={{textWrap: 'balance'}}
          >
            สร้าง Ansible Playbook ภาษาไทยสำหรับมือใหม่ พร้อมคำอธิบายทีละส่วน
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#A7B3C5] sm:text-[15px]">
            เลือกระบบปฏิบัติการและงานที่ต้องการ หรือพิมพ์ความต้องการเพิ่มเติมเอง ระบบจะสร้าง YAML จากเทมเพลตฝั่งเบราว์เซอร์ทันที โดยไม่ใส่รหัสผ่านลงในไฟล์ Playbook
          </p>
        </div>

        {/* Two-Column Interactive Workbench */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
          <div className="lg:col-span-5">
            <ConfigPanel
              config={config}
              secretWarnings={playbook.secretWarnings}
              customMatchedLabels={playbook.customMatchedLabels}
              onChange={setConfig}
              onReset={handleReset}
            />
          </div>

          <div className="lg:col-span-7 lg:sticky lg:top-[76px]">
            <OutputPanel
              playbook={playbook}
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              onCopyText={copyToClipboard}
              onDownloadPlaybook={handleDownloadPlaybook}
              onDownloadInventory={handleDownloadInventory}
            />
          </div>
        </div>
      </main>

      <footer className="mt-10 border-t border-[#252E3D] bg-[#141A24]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-[#93A0B4] sm:px-6 lg:px-8">
          <p>
            Ansible Thai Lab · สร้าง Playbook จากเทมเพลตฝั่งเบราว์เซอร์ 100% ไม่มีการส่งข้อมูลหรือเก็บรหัสผ่าน
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('run')}
              className="hover:text-[#E6ECF4] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              คู่มือ Ansible Vault
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('deploy')}
              className="hover:text-[#E6ECF4] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              วิธี Deploy GitHub Pages
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
