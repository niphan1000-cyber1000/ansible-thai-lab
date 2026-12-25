import {Check, Copy, Download, KeyRound} from 'lucide-react';
import {useState} from 'react';
import type {GeneratedPlaybook} from '../lib/types';

interface RunGuidePanelProps {
  playbook: GeneratedPlaybook;
  onCopyText: (text: string) => Promise<boolean>;
  onDownloadInventory: () => void;
}

export function RunGuidePanel({
  playbook,
  onCopyText,
  onDownloadInventory,
}: RunGuidePanelProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, text: string) => {
    const ok = await onCopyText(text);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    }
  };

  const steps: {key: string; title: string; detail: string; cmd: string}[] = [];

  if (playbook.runCommands.installCollections) {
    steps.push({
      key: 'collections',
      title: 'ติดตั้ง Ansible Collections ที่ต้องใช้',
      detail: `Playbook นี้เรียกใช้โมดูลจาก ${playbook.requiredCollections.join(', ')}`,
      cmd: playbook.runCommands.installCollections,
    });
  }

  steps.push(
    {
      key: 'syntax',
      title: 'ตรวจไวยากรณ์ YAML ก่อนรัน',
      detail: 'ตรวจสอบความถูกต้องของโครงสร้างไฟล์โดยยังไม่เชื่อมต่อไปยังเซิร์ฟเวอร์',
      cmd: playbook.runCommands.syntaxCheck,
    },
    {
      key: 'dryrun',
      title: 'ทดลองรันแบบ Dry-Run (แนะนำสำหรับมือใหม่)',
      detail: 'ดูรายการสิ่งที่จะเปลี่ยนด้วย --check --diff โดยยังไม่แก้ไขเซิร์ฟเวอร์จริง (-K ใช้ถามรหัส sudo เฉพาะตอนรัน)',
      cmd: playbook.runCommands.dryRun,
    },
    {
      key: 'apply',
      title: 'รันใช้งานจริง',
      detail: 'เมื่อตรวจรายการจาก Dry-Run เรียบร้อยแล้วจึงสั่งทำงานจริง',
      cmd: playbook.runCommands.apply,
    }
  );

  return (
    <div className="divide-y divide-[#202836]">
      {/* Inventory section */}
      <div className="p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#EEF2F8]">
              1. สร้างไฟล์ inventory.ini
            </h3>
            <p className="mt-0.5 text-xs text-[#9AA7B8]">
              แทนที่ IP 203.0.113.10 ด้วย IP จริงของเซิร์ฟเวอร์ และใช้ SSH Key แทนรหัสผ่าน
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopy('inventory', playbook.inventoryTemplate)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#323E52] bg-[#1A2230] px-2.5 py-1.5 text-xs font-medium text-[#E6ECF4] hover:bg-[#232D3F] whitespace-nowrap shrink-0"
            >
              {copiedKey === 'inventory' ? (
                <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedKey === 'inventory' ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
            </button>
            <button
              type="button"
              onClick={onDownloadInventory}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#323E52] bg-[#1A2230] px-2.5 py-1.5 text-xs font-medium text-[#E6ECF4] hover:bg-[#232D3F] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>inventory.ini</span>
            </button>
          </div>
        </div>
        <pre className="overflow-x-auto rounded-lg bg-[#0A0E14] p-4 font-mono text-xs leading-relaxed text-[#DFE6F0]">
          {playbook.inventoryTemplate}
        </pre>
      </div>

      {/* Run commands */}
      <div className="p-5 sm:p-6">
        <h3 className="mb-3 text-sm font-semibold text-[#EEF2F8]">
          2. ลำดับคำสั่งรัน Playbook
        </h3>
        <ol className="space-y-4">
          {steps.map((step, index) => (
            <li key={step.key}>
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <p className="text-xs font-semibold text-[#E6ECF4]">
                  <span className="mr-1.5 font-mono text-[#EE7161] tabular-nums">
                    {index + 1}.
                  </span>
                  {step.title}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopy(step.key, step.cmd)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#93A0B4] hover:text-[#EEF2F8] whitespace-nowrap shrink-0"
                >
                  {copiedKey === step.key ? (
                    <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedKey === step.key ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
                </button>
              </div>
              <p className="mb-2 text-xs text-[#9AA7B8]">{step.detail}</p>
              <pre className="overflow-x-auto rounded-md bg-[#0A0E14] px-3.5 py-2.5 font-mono text-xs text-[#95DF9E]">
                {step.cmd}
              </pre>
            </li>
          ))}
        </ol>
      </div>

      {/* Security best practice without passwords */}
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-[#34D399]" aria-hidden="true" />
          <div className="min-w-0 flex-1 space-y-2">
            <h3 className="text-sm font-semibold text-[#EEF2F8]">
              วิธีจัดการรหัสผ่านอย่างปลอดภัย (แทนการใส่ใน Playbook)
            </h3>
            <div className="grid grid-cols-1 gap-3 pt-1 text-xs leading-relaxed text-[#9AA7B8] sm:grid-cols-3">
              <div>
                <p className="font-semibold text-[#E6ECF4]">1. SSH Public Key</p>
                <p className="mt-1">
                  ใช้ <code className="text-[#E6ECF4]">ssh-keygen -t ed25519</code> แล้วส่งเฉพาะไฟล์ <code className="text-[#E6ECF4]">.pub</code> ขึ้นเซิร์ฟเวอร์
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#E6ECF4]">2. ถามรหัสตอนรัน (-K)</p>
                <p className="mt-1">
                  เติม <code className="text-[#E6ECF4]">--ask-become-pass</code> เพื่อให้ Ansible ถามรหัส sudo ใน terminal โดยไม่บันทึกไฟล์
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#E6ECF4]">3. Ansible Vault</p>
                <p className="mt-1">
                  เก็บค่าความลับแยกด้วย <code className="text-[#E6ECF4]">ansible-vault create vault.yml</code> แล้วรันด้วย <code className="text-[#E6ECF4]">--ask-vault-pass</code>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
