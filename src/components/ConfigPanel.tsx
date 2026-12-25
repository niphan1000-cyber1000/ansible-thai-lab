import {AlertTriangle, RotateCcw} from 'lucide-react';
import type {PlaybookConfig, PresetTaskId, SecretWarning, TargetOS} from '../lib/types';

interface ConfigPanelProps {
  config: PlaybookConfig;
  secretWarnings: SecretWarning[];
  customMatchedLabels: string[];
  onChange: (next: PlaybookConfig) => void;
  onReset: () => void;
}

const PRESET_TASKS: {
  id: PresetTaskId;
  title: string;
  description: string;
  ubuntuHint: string;
  rockyHint: string;
}[] = [
  {
    id: 'nginx',
    title: 'ติดตั้ง Nginx',
    description: 'เว็บเซิร์ฟเวอร์สำหรับโฮสต์เว็บหรือทำ Reverse Proxy พร้อมเปิดบริการตอนบูต',
    ubuntuHint: 'apt · sites-enabled',
    rockyHint: 'dnf · conf.d',
  },
  {
    id: 'docker',
    title: 'ติดตั้ง Docker',
    description: 'Docker Engine จาก Official Repository พร้อมตัวเลือก Compose Plugin',
    ubuntuHint: 'download.docker.com/ubuntu',
    rockyHint: 'docker-ce.repo (RHEL)',
  },
  {
    id: 'user',
    title: 'สร้าง User (ไม่ใส่รหัสผ่าน)',
    description: 'สร้างบัญชีผู้ใช้ Linux พร้อมตั้ง SSH Public Key และล็อกรหัสผ่านด้วย password: "!"',
    ubuntuHint: 'กลุ่ม sudo',
    rockyHint: 'กลุ่ม wheel',
  },
  {
    id: 'firewall',
    title: 'ตั้งค่า Firewall',
    description: 'เปิดพอร์ต SSH ก่อนเสมอเพื่อกันหลุดการเชื่อมต่อ แล้วจึงเปิดพอร์ตเว็บหรือพอร์ตกำหนดเอง',
    ubuntuHint: 'UFW',
    rockyHint: 'firewalld',
  },
];

const QUICK_CUSTOM_PROMPTS: {label: string; value: string}[] = [
  {label: 'PostgreSQL', value: 'ติดตั้ง postgresql'},
  {label: 'Redis', value: 'ติดตั้ง redis'},
  {label: 'Node.js 24 + PM2', value: 'ติดตั้ง nodejs 24 และ pm2'},
  {label: 'Certbot HTTPS', value: 'ติดตั้ง certbot สำหรับ https'},
  {label: 'Timezone ไทย', value: 'ตั้ง timezone Asia/Bangkok'},
  {label: 'ปิด root SSH', value: 'ปิด root login และปิด login ด้วยรหัสผ่าน ssh'},
  {label: 'Fail2ban', value: 'ติดตั้ง fail2ban'},
  {label: 'git curl vim htop', value: 'ติดตั้ง git curl vim htop'},
];

export function ConfigPanel({
  config,
  secretWarnings,
  customMatchedLabels,
  onChange,
  onReset,
}: ConfigPanelProps) {
  const setOS = (os: TargetOS) => {
    onChange({...config, os});
  };

  const toggleTask = (id: PresetTaskId) => {
    const exists = config.selectedTasks.includes(id);
    const selectedTasks = exists
      ? config.selectedTasks.filter((t) => t !== id)
      : [...config.selectedTasks, id];
    onChange({...config, selectedTasks});
  };

  const appendCustomPrompt = (snippet: string) => {
    const current = config.customRequirement.trim();
    if (current.toLowerCase().includes(snippet.toLowerCase())) return;
    const nextText = current ? `${current}\n${snippet}` : snippet;
    onChange({...config, customRequirement: nextText});
  };

  return (
    <section
      aria-label="ตั้งค่าสร้าง Ansible Playbook"
      className="rounded-xl border border-[#252E3D] bg-[#141A24] divide-y divide-[#252E3D]"
    >
      {/* 01. OS Selection */}
      <div className="p-5 sm:p-6">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2 className="text-base font-semibold tracking-[0.01em] text-[#EEF2F8]">
            01. เลือกระบบปฏิบัติการ
          </h2>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#93A0B4] transition-colors hover:text-[#F07A6B] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC4A38]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>รีเซ็ตค่าเริ่มต้น</span>
          </button>
        </div>

        <div
          role="radiogroup"
          aria-label="ระบบปฏิบัติการเป้าหมาย"
          className="grid grid-cols-1 gap-2 rounded-lg bg-[#0D1117] p-1 sm:grid-cols-2"
        >
          {(
            [
              {
                id: 'ubuntu' as TargetOS,
                name: 'Ubuntu',
                meta: '22.04 / 24.04 · apt · ufw',
              },
              {
                id: 'rocky' as TargetOS,
                name: 'Rocky Linux',
                meta: '9 · dnf · firewalld',
              },
            ] as const
          ).map((item) => {
            const active = config.os === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setOS(item.id)}
                className={`flex min-h-[48px] flex-col items-start rounded-md px-3.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC4A38] ${
                  active
                    ? 'bg-[#1D2636] text-[#EEF2F8] ring-1 ring-[#3A475E]'
                    : 'text-[#93A0B4] hover:text-[#E6ECF4]'
                }`}
              >
                <span className="text-sm font-semibold">{item.name}</span>
                <span className={`font-mono text-xs ${active ? 'text-[#B5C1D2]' : 'text-[#8492A6]'}`}>
                  {item.meta}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 02. Preset Tasks */}
      <div className="p-5 sm:p-6">
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold tracking-[0.01em] text-[#EEF2F8]">
            02. เลือกงานที่ต้องการ
          </h2>
          <span className="text-xs text-[#93A0B4] tabular-nums">
            เลือกแล้ว {config.selectedTasks.length}/4 งาน
          </span>
        </div>
        <p className="mb-4 text-xs text-[#93A0B4]">
          ติ๊กเลือกได้มากกว่า 1 งาน ระบบจะจัดลำดับ task และปรับโมดูลตาม OS ให้อัตโนมัติ
        </p>

        <div className="divide-y divide-[#202836]">
          {PRESET_TASKS.map((task) => {
            const checked = config.selectedTasks.includes(task.id);
            const checkboxId = `task-toggle-${task.id}`;
            return (
              <div key={task.id} className="py-3.5 first:pt-0 last:pb-0">
                <label
                  htmlFor={checkboxId}
                  className="flex cursor-pointer items-start gap-3"
                >
                  <input
                    id={checkboxId}
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleTask(task.id)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#3A475E] bg-[#0D1117] accent-[#DC4A38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC4A38]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="text-sm font-semibold text-[#E6ECF4]">
                        {task.title}
                      </span>
                      <span className="font-mono text-xs text-[#8E9CB1]">
                        {config.os === 'ubuntu' ? task.ubuntuHint : task.rockyHint}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#9AA7B8]">
                      {task.description}
                    </p>
                  </div>
                </label>

                {/* Inline task-specific configuration */}
                {checked && task.id === 'nginx' && (
                  <div className="mt-3 ml-7 space-y-3 rounded-lg bg-[#1A2230] p-3.5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="nginx-port"
                          className="mb-1 block text-xs font-medium text-[#C5CEDB]"
                        >
                          พอร์ต HTTP
                        </label>
                        <input
                          id="nginx-port"
                          type="number"
                          min={1}
                          max={65535}
                          value={config.nginx.port}
                          onChange={(e) =>
                            onChange({
                              ...config,
                              nginx: {...config.nginx, port: Number(e.target.value) || 80},
                            })
                          }
                          className="w-full rounded-md border border-[#323E52] bg-[#0D1117] px-3 py-1.5 font-mono text-sm tabular-nums text-[#E6ECF4] focus:border-[#DC4A38] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="nginx-server-name"
                          className="mb-1 block text-xs font-medium text-[#C5CEDB]"
                        >
                          server_name (โดเมน)
                        </label>
                        <input
                          id="nginx-server-name"
                          type="text"
                          value={config.nginx.serverName}
                          placeholder="_ หรือ example.com"
                          onChange={(e) =>
                            onChange({
                              ...config,
                              nginx: {...config.nginx, serverName: e.target.value},
                            })
                          }
                          className="w-full rounded-md border border-[#323E52] bg-[#0D1117] px-3 py-1.5 font-mono text-sm text-[#E6ECF4] placeholder:text-[#667387] focus:border-[#DC4A38] focus:outline-none"
                        />
                      </div>
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-[#C5CEDB]">
                      <input
                        type="checkbox"
                        checked={config.nginx.createSamplePage}
                        onChange={(e) =>
                          onChange({
                            ...config,
                            nginx: {...config.nginx, createSamplePage: e.target.checked},
                          })
                        }
                        className="h-3.5 w-3.5 accent-[#DC4A38]"
                      />
                      <span>สร้างหน้าเว็บทดสอบ (index.html)</span>
                    </label>
                  </div>
                )}

                {checked && task.id === 'docker' && (
                  <div className="mt-3 ml-7 space-y-2.5 rounded-lg bg-[#1A2230] p-3.5">
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-[#C5CEDB]">
                      <input
                        type="checkbox"
                        checked={config.docker.installComposePlugin}
                        onChange={(e) =>
                          onChange({
                            ...config,
                            docker: {...config.docker, installComposePlugin: e.target.checked},
                          })
                        }
                        className="h-3.5 w-3.5 accent-[#DC4A38]"
                      />
                      <span>ติดตั้ง Docker Compose Plugin (คำสั่ง docker compose)</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-[#C5CEDB]">
                      <input
                        type="checkbox"
                        checked={config.docker.addUserToGroup}
                        onChange={(e) =>
                          onChange({
                            ...config,
                            docker: {...config.docker, addUserToGroup: e.target.checked},
                          })
                        }
                        className="h-3.5 w-3.5 accent-[#DC4A38]"
                      />
                      <span>เพิ่มผู้ใช้เข้ากลุ่ม docker (รันโดยไม่ต้องใส่ sudo)</span>
                    </label>
                    {config.docker.addUserToGroup && (
                      <div className="pt-1">
                        <label
                          htmlFor="docker-user"
                          className="mb-1 block text-xs font-medium text-[#C5CEDB]"
                        >
                          ชื่อผู้ใช้ที่เพิ่มเข้ากลุ่ม docker
                        </label>
                        <input
                          id="docker-user"
                          type="text"
                          value={config.docker.dockerUser}
                          onChange={(e) =>
                            onChange({
                              ...config,
                              docker: {...config.docker, dockerUser: e.target.value},
                            })
                          }
                          placeholder="deploy"
                          className="w-full rounded-md border border-[#323E52] bg-[#0D1117] px-3 py-1.5 font-mono text-sm text-[#E6ECF4] placeholder:text-[#667387] focus:border-[#DC4A38] focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                )}

                {checked && task.id === 'user' && (
                  <div className="mt-3 ml-7 space-y-3 rounded-lg bg-[#1A2230] p-3.5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="linux-username"
                          className="mb-1 block text-xs font-medium text-[#C5CEDB]"
                        >
                          ชื่อผู้ใช้ (Username)
                        </label>
                        <input
                          id="linux-username"
                          type="text"
                          value={config.user.username}
                          placeholder="deploy"
                          onChange={(e) =>
                            onChange({
                              ...config,
                              user: {...config.user, username: e.target.value},
                            })
                          }
                          className="w-full rounded-md border border-[#323E52] bg-[#0D1117] px-3 py-1.5 font-mono text-sm text-[#E6ECF4] placeholder:text-[#667387] focus:border-[#DC4A38] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="user-shell"
                          className="mb-1 block text-xs font-medium text-[#C5CEDB]"
                        >
                          Shell เริ่มต้น
                        </label>
                        <select
                          id="user-shell"
                          value={config.user.shell}
                          onChange={(e) =>
                            onChange({
                              ...config,
                              user: {
                                ...config.user,
                                shell: e.target.value as '/bin/bash' | '/bin/sh',
                              },
                            })
                          }
                          className="w-full rounded-md border border-[#323E52] bg-[#0D1117] py-1.5 pl-3 pr-8 font-mono text-sm text-[#E6ECF4] focus:border-[#DC4A38] focus:outline-none"
                        >
                          <option value="/bin/bash">/bin/bash</option>
                          <option value="/bin/sh">/bin/sh</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="user-ssh-key"
                        className="mb-1 block text-xs font-medium text-[#C5CEDB]"
                      >
                        ตำแหน่งไฟล์ SSH Public Key บนเครื่องคุณ (.pub เท่านั้น)
                      </label>
                      <input
                        id="user-ssh-key"
                        type="text"
                        value={config.user.sshKeyPath}
                        placeholder="~/.ssh/id_ed25519.pub"
                        onChange={(e) =>
                          onChange({
                            ...config,
                            user: {...config.user, sshKeyPath: e.target.value},
                          })
                        }
                        className="w-full rounded-md border border-[#323E52] bg-[#0D1117] px-3 py-1.5 font-mono text-sm text-[#E6ECF4] placeholder:text-[#667387] focus:border-[#DC4A38] focus:outline-none"
                      />
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-[#C5CEDB]">
                      <input
                        type="checkbox"
                        checked={config.user.grantSudo}
                        onChange={(e) =>
                          onChange({
                            ...config,
                            user: {...config.user, grantSudo: e.target.checked},
                          })
                        }
                        className="h-3.5 w-3.5 accent-[#DC4A38]"
                      />
                      <span>
                        ให้สิทธิ์ sudo (กลุ่ม {config.os === 'ubuntu' ? 'sudo' : 'wheel'})
                      </span>
                    </label>
                  </div>
                )}

                {checked && task.id === 'firewall' && (
                  <div className="mt-3 ml-7 space-y-3 rounded-lg bg-[#1A2230] p-3.5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="fw-ssh-port"
                          className="mb-1 block text-xs font-medium text-[#C5CEDB]"
                        >
                          พอร์ต SSH (เปิดก่อนเสมอ)
                        </label>
                        <input
                          id="fw-ssh-port"
                          type="number"
                          min={1}
                          max={65535}
                          value={config.firewall.sshPort}
                          onChange={(e) =>
                            onChange({
                              ...config,
                              firewall: {
                                ...config.firewall,
                                sshPort: Number(e.target.value) || 22,
                              },
                            })
                          }
                          className="w-full rounded-md border border-[#323E52] bg-[#0D1117] px-3 py-1.5 font-mono text-sm tabular-nums text-[#E6ECF4] focus:border-[#DC4A38] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="fw-extra-ports"
                          className="mb-1 block text-xs font-medium text-[#C5CEDB]"
                        >
                          พอร์ตเพิ่มเติม (คั่นด้วยจุลภาค)
                        </label>
                        <input
                          id="fw-extra-ports"
                          type="text"
                          value={config.firewall.extraPorts}
                          placeholder="เช่น 8080, 3000"
                          onChange={(e) =>
                            onChange({
                              ...config,
                              firewall: {...config.firewall, extraPorts: e.target.value},
                            })
                          }
                          className="w-full rounded-md border border-[#323E52] bg-[#0D1117] px-3 py-1.5 font-mono text-sm text-[#E6ECF4] placeholder:text-[#667387] focus:border-[#DC4A38] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-4">
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-[#C5CEDB]">
                        <input
                          type="checkbox"
                          checked={config.firewall.allowHttp}
                          onChange={(e) =>
                            onChange({
                              ...config,
                              firewall: {...config.firewall, allowHttp: e.target.checked},
                            })
                          }
                          className="h-3.5 w-3.5 accent-[#DC4A38]"
                        />
                        <span>HTTP (80/tcp)</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-[#C5CEDB]">
                        <input
                          type="checkbox"
                          checked={config.firewall.allowHttps}
                          onChange={(e) =>
                            onChange({
                              ...config,
                              firewall: {...config.firewall, allowHttps: e.target.checked},
                            })
                          }
                          className="h-3.5 w-3.5 accent-[#DC4A38]"
                        />
                        <span>HTTPS (443/tcp)</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 03. Custom Requirement */}
      <div className="p-5 sm:p-6">
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <label
            htmlFor="custom-requirement"
            className="text-base font-semibold tracking-[0.01em] text-[#EEF2F8]"
          >
            03. พิมพ์ความต้องการเพิ่มเติมเอง
          </label>
          {config.customRequirement.trim() && (
            <button
              type="button"
              onClick={() => onChange({...config, customRequirement: ''})}
              className="text-xs font-medium text-[#93A0B4] hover:text-[#F07A6B] whitespace-nowrap shrink-0"
            >
              ล้างข้อความ
            </button>
          )}
        </div>
        <p className="mb-3 text-xs text-[#93A0B4]">
          ระบบสร้างจากเทมเพลต JavaScript ฝั่งเบราว์เซอร์ (ไม่ส่งข้อมูลออกนอกเครื่อง) เช่น PostgreSQL, Redis, Node.js, Timezone หรือ &ldquo;เปิด port 8080&rdquo;
        </p>

        <textarea
          id="custom-requirement"
          rows={3}
          value={config.customRequirement}
          onChange={(e) => onChange({...config, customRequirement: e.target.value})}
          placeholder="ตัวอย่าง: ติดตั้ง postgresql และ redis ตั้ง timezone Asia/Bangkok สร้างโฟลเดอร์ /var/www/app"
          className="w-full rounded-lg border border-[#323E52] bg-[#0D1117] px-3.5 py-2.5 text-sm leading-relaxed text-[#E6ECF4] placeholder:text-[#667387] focus:border-[#DC4A38] focus:outline-none"
        />

        {/* Interactive suggestion buttons */}
        <div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="ตัวอย่างคำสั่งเพิ่มอัตโนมัติ">
          {QUICK_CUSTOM_PROMPTS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => appendCustomPrompt(item.value)}
              className="rounded-md bg-[#1A2230] px-2.5 py-1 text-xs font-medium text-[#C5CEDB] transition-colors hover:bg-[#242F42] hover:text-[#EEF2F8] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#DC4A38]"
            >
              + {item.label}
            </button>
          ))}
        </div>

        {/* Quiet inline metadata for matched templates */}
        {customMatchedLabels.length > 0 && (
          <p className="mt-3 text-xs text-[#93A0B4]">
            <span className="font-medium text-[#E6ECF4]">เทมเพลตที่จับคู่ได้:</span>{' '}
            {customMatchedLabels.join(' · ')}
          </p>
        )}

        {/* Active Password / Secret Guardrail Alert */}
        {secretWarnings.length > 0 && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-[#6B4F12] bg-[#261D0D] p-3.5 text-xs text-[#FDE68A]"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold text-[#FCD34D]">
                  ป้องกันรหัสผ่านอัตโนมัติ ({secretWarnings.length} รายการ)
                </p>
                {secretWarnings.map((w) => (
                  <p key={w.id} className="leading-relaxed">
                    {w.message}
                  </p>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 04. Playbook Metadata */}
      <div className="p-5 sm:p-6">
        <h2 className="mb-3 text-base font-semibold tracking-[0.01em] text-[#EEF2F8]">
          04. ตั้งค่าไฟล์ Playbook
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="play-name"
              className="mb-1 block text-xs font-medium text-[#C5CEDB]"
            >
              ชื่อ Play
            </label>
            <input
              id="play-name"
              type="text"
              value={config.playName}
              onChange={(e) => onChange({...config, playName: e.target.value})}
              className="w-full rounded-md border border-[#323E52] bg-[#0D1117] px-3 py-1.5 text-sm text-[#E6ECF4] focus:border-[#DC4A38] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="play-hosts"
              className="mb-1 block text-xs font-medium text-[#C5CEDB]"
            >
              กลุ่มเครื่องเป้าหมาย (hosts)
            </label>
            <input
              id="play-hosts"
              type="text"
              value={config.hosts}
              placeholder="webservers หรือ all"
              onChange={(e) => onChange({...config, hosts: e.target.value})}
              className="w-full rounded-md border border-[#323E52] bg-[#0D1117] px-3 py-1.5 font-mono text-sm text-[#E6ECF4] placeholder:text-[#667387] focus:border-[#DC4A38] focus:outline-none"
            />
          </div>
        </div>
        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-[#C5CEDB]">
          <input
            type="checkbox"
            checked={config.become}
            onChange={(e) => onChange({...config, become: e.target.checked})}
            className="h-3.5 w-3.5 accent-[#DC4A38]"
          />
          <span>ใช้สิทธิ์ผู้ดูแลระบบ (become: true)</span>
        </label>
      </div>
    </section>
  );
}
