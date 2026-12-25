import {Check, Copy, FolderGit2} from 'lucide-react';
import {useState} from 'react';

interface DeployPagesPanelProps {
  onCopyText: (text: string) => Promise<boolean>;
}

const WORKFLOW_PREVIEW = `name: Deploy static site to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write`;

const VITE_BASE_PREVIEW = `function resolveBasePath(command) {
  const explicitBase = process.env.VITE_BASE_PATH?.trim();
  if (explicitBase) return explicitBase.endsWith('/') ? explicitBase : \`\${explicitBase}/\`;
  const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1];
  if (repoName) return repoName.endsWith('.github.io') ? '/' : \`/\${repoName}/\`;
  return command === 'build' ? './' : '/';
}`;

export function DeployPagesPanel({onCopyText}: DeployPagesPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyCmd = async () => {
    const ok = await onCopyText('VITE_BASE_PATH="/your-repo-name/" npm run build');
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="divide-y divide-[#EDF0F4]">
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <FolderGit2 className="mt-0.5 h-5 w-5 shrink-0 text-[#C93B2B]" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-[#18202C]">
              พร้อม Deploy เป็นเว็บ Static บน GitHub Pages
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#526071]">
              แอปนี้ทำงานฝั่งเบราว์เซอร์ 100% ไม่มี Backend Server และไม่เรียกใช้ Gemini API หรือ API Key ใด ๆ จึงนำไฟล์ที่ build ไปโฮสต์ฟรีบน GitHub Pages ได้ทันที
            </p>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <h3 className="mb-3 text-sm font-semibold text-[#18202C]">
          3 ขั้นตอนเปิดใช้งาน GitHub Pages
        </h3>
        <ol className="space-y-3 text-sm text-[#2C3748]">
          <li className="flex gap-3">
            <span className="font-mono text-xs font-semibold text-[#C93B2B] tabular-nums pt-0.5">
              01.
            </span>
            <div>
              <p className="font-medium text-[#18202C]">Push โปรเจกต์ขึ้น GitHub (branch main)</p>
              <p className="mt-0.5 text-xs text-[#526071]">
                มีไฟล์ <code className="text-[#18202C]">.github/workflows/deploy.yml</code> และ <code className="text-[#18202C]">public/.nojekyll</code> เตรียมไว้ให้แล้ว
              </p>
            </div>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs font-semibold text-[#C93B2B] tabular-nums pt-0.5">
              02.
            </span>
            <div>
              <p className="font-medium text-[#18202C]">เปิด GitHub Actions เป็นแหล่งเผยแพร่</p>
              <p className="mt-0.5 text-xs text-[#526071]">
                ไปที่ Repository → Settings → Pages → Build and deployment → Source เลือก <strong>GitHub Actions</strong>
              </p>
            </div>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs font-semibold text-[#C93B2B] tabular-nums pt-0.5">
              03.
            </span>
            <div>
              <p className="font-medium text-[#18202C]">Base path ของ Vite ตั้งตามชื่อ Repo อัตโนมัติ</p>
              <p className="mt-0.5 text-xs text-[#526071]">
                Workflow ส่ง <code className="text-[#18202C]">GITHUB_REPOSITORY</code> เข้า <code className="text-[#18202C]">npm run build</code> เพื่อให้ path ของ assets ตรงกับ <code className="text-[#18202C]">/&lt;ชื่อ-repo&gt;/</code> โดยไม่ต้องแก้โค้ดเอง
              </p>
            </div>
          </li>
        </ol>
      </div>

      <div className="p-5 sm:p-6 space-y-4">
        <div>
          <p className="mb-2 text-xs font-semibold text-[#18202C]">
            การตั้งค่า <code className="font-mono">vite.config.ts</code> (base path อัตโนมัติ)
          </p>
          <pre className="overflow-x-auto rounded-lg bg-[#121721] p-3.5 font-mono text-xs leading-relaxed text-[#E5EAF2]">
            {VITE_BASE_PREVIEW}
          </pre>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-[#18202C]">
            ส่วนหัวของ <code className="font-mono">.github/workflows/deploy.yml</code>
          </p>
          <pre className="overflow-x-auto rounded-lg bg-[#121721] p-3.5 font-mono text-xs leading-relaxed text-[#E5EAF2]">
            {WORKFLOW_PREVIEW}
          </pre>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#526071]">
              หากต้องการกำหนดชื่อ repo เองตอน build บนเครื่อง:
            </p>
            <button
              type="button"
              onClick={handleCopyCmd}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#526071] hover:text-[#18202C] whitespace-nowrap shrink-0"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
            </button>
          </div>
          <pre className="overflow-x-auto rounded-md bg-[#121721] px-3.5 py-2.5 font-mono text-xs text-[#9EE493]">
            VITE_BASE_PATH=&quot;/your-repo-name/&quot; npm run build
          </pre>
        </div>
      </div>
    </div>
  );
}
