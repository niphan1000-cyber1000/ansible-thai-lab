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
    <div className="divide-y divide-[#EDF0F4]">
      {/* Inventory section */}
      <div className="p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#18202C]">
              1. สร้างไฟล์ inventory.ini
            </h3>
            <p className="mt-0.5 text-xs text-[#526071]">
              แทนที่ IP 203.0.113.10 ด้วย IP จริงของเซิร์ฟเวอร์ และใช้ SSH Key แทนรหัสผ่าน
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopy('inventory', playbook.inventoryTemplate)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D5DBE3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#18202C] hover:bg-[#F6F8FA] whitespace-nowrap shrink-0"
            >
              {copiedKey === 'inventory' ? (
                <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedKey === 'inventory' ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
            </button>
            <button
              type="button"
              onClick={onDownloadInventory}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D5DBE3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#18202C] hover:bg-[#F6F8FA] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>inventory.ini</span>
            </button>
          </div>
        </div>
        <pre className="overflow-x-auto rounded-lg bg-[#121721] p-4 font-mono text-xs leading-relaxed text-[#E5EAF2]">
          {playbook.inventoryTemplate}
        </pre>
      </div>

      {/* Run commands */}
      <div className="p-5 sm:p-6">
        <h3 className="mb-3 text-sm font-semibold text-[#18202C]">
          2. ลำดับคำสั่งรัน Playbook
        </h3>
        <ol className="space-y-4">
          {steps.map((step, index) => (
            <li key={step.key}>
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <p className="text-xs font-semibold text-[#18202C]">
                  <span className="mr-1.5 font-mono text-[#C93B2B] tabular-nums">
                    {index + 1}.
                  </span>
                  {step.title}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopy(step.key, step.cmd)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#526071] hover:text-[#18202C] whitespace-nowrap shrink-0"
                >
                  {copiedKey === step.key ? (
                    <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedKey === step.key ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
                </button>
              </div>
              <p className="mb-2 text-xs text-[#526071]">{step.detail}</p>
              <pre className="overflow-x-auto rounded-md bg-[#121721] px-3.5 py-2.5 font-mono text-xs text-[#9EE493]">
                {step.cmd}
              </pre>
            </li>
          ))}
        </ol>
      </div>

      {/* Security best practice without passwords */}
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E]" aria-hidden="true" />
          <div className="min-w-0 flex-1 space-y-2">
            <h3 className="text-sm font-semibold text-[#18202C]">
              วิธีจัดการรหัสผ่านอย่างปลอดภัย (แทนการใส่ใน Playbook)
            </h3>
            <div className="grid grid-cols-1 gap-3 pt-1 text-xs leading-relaxed text-[#526071] sm:grid-cols-3">
              <div>
                <p className="font-semibold text-[#18202C]">1. SSH Public Key</p>
                <p className="mt-1">
                  ใช้ <code className="text-[#18202C]">ssh-keygen -t ed25519</code> แล้วส่งเฉพาะไฟล์ <code className="text-[#18202C]">.pub</code> ขึ้นเซิร์ฟเวอร์
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#18202C]">2. ถามรหัสตอนรัน (-K)</p>
                <p className="mt-1">
                  เติม <code className="text-[#18202C]">--ask-become-pass</code> เพื่อให้ Ansible ถามรหัส sudo ใน terminal โดยไม่บันทึกไฟล์
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#18202C]">3. Ansible Vault</p>
                <p className="mt-1">
                  เก็บค่าความลับแยกด้วย <code className="text-[#18202C]">ansible-vault create vault.yml</code> แล้วรันด้วย <code className="text-[#18202C]">--ask-vault-pass</code>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
