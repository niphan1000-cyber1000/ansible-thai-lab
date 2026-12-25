import {parseCustomRequirement} from './customTemplates';
import {
  auditConfigSecrets,
  parseExtraPorts,
  sanitizeHostPattern,
  sanitizeLinuxUsername,
  sanitizePort,
  sanitizeServerName,
  sanitizeSshKeyPath,
  yamlQuote,
} from './security';
import type {
  ExplanationSection,
  GeneratedPlaybook,
  PlaybookConfig,
  SafetyNotice,
} from './types';

class YamlBuilder {
  public readonly lines: string[] = [];
  public readonly sections: ExplanationSection[] = [];
  private orderCounter = 0;

  pushRaw(line: string): void {
    this.lines.push(line);
  }

  pushBlock(
    indentSpaces: number,
    blockLines: string[],
    meta: Omit<ExplanationSection, 'order' | 'startLine' | 'endLine'>
  ): void {
    const pad = ' '.repeat(indentSpaces);
    const startLine = this.lines.length + 1;
    for (const l of blockLines) {
      this.lines.push(l === '' ? '' : `${pad}${l}`);
    }
    const endLine = this.lines.length;
    this.orderCounter += 1;
    this.sections.push({
      ...meta,
      order: this.orderCounter,
      startLine,
      endLine,
    });
  }

  pushBlank(): void {
    if (this.lines.length > 0 && this.lines[this.lines.length - 1] !== '') {
      this.lines.push('');
    }
  }
}

export const DEFAULT_PLAYBOOK_CONFIG: PlaybookConfig = {
  os: 'ubuntu',
  hosts: 'webservers',
  playName: 'ตั้งค่าเซิร์ฟเวอร์พื้นฐานด้วย Ansible',
  become: true,
  selectedTasks: ['nginx', 'firewall'],
  nginx: {
    port: 80,
    serverName: '_',
    createSamplePage: true,
  },
  docker: {
    addUserToGroup: true,
    dockerUser: 'deploy',
    installComposePlugin: true,
  },
  user: {
    username: 'deploy',
    sshKeyPath: '~/.ssh/id_ed25519.pub',
    grantSudo: true,
    shell: '/bin/bash',
  },
  firewall: {
    sshPort: 22,
    allowHttp: true,
    allowHttps: true,
    extraPorts: '',
  },
  customRequirement: '',
};

export function buildPlaybookFilename(config: PlaybookConfig): string {
  const parts: string[] = [config.os];
  for (const t of config.selectedTasks) {
    parts.push(t);
  }
  if (config.customRequirement.trim().length > 0) {
    parts.push('custom');
  }
  if (parts.length === 1) {
    parts.push('playbook');
  }
  return `${parts.join('-')}.yml`;
}

export function generatePlaybook(config: PlaybookConfig): GeneratedPlaybook {
  const {warnings: secretWarnings, sanitizedCustomRequirement} = auditConfigSecrets(config);
  const customBlocks = parseCustomRequirement(sanitizedCustomRequirement, config.os);
  const isEmpty = config.selectedTasks.length === 0 && customBlocks.length === 0;

  const hosts = sanitizeHostPattern(config.hosts, 'all');
  const playName = config.playName.trim() || 'ตั้งค่าเซิร์ฟเวอร์พื้นฐานด้วย Ansible';
  const osLabel = config.os === 'ubuntu' ? 'Ubuntu (apt / ufw)' : 'Rocky Linux (dnf / firewalld)';
  const filename = buildPlaybookFilename(config);

  const collectionsSet = new Set<string>();
  const safetyNotices: SafetyNotice[] = [];
  const handlers: {name: string; lines: string[]; summary: string; why: string; tip: string}[] = [];

  const registerHandler = (h: {
    name: string;
    lines: string[];
    summary: string;
    why: string;
    tip: string;
  }) => {
    if (!handlers.some((existing) => existing.name === h.name)) {
      handlers.push(h);
    }
  };

  const builder = new YamlBuilder();

  builder.pushRaw('---');
  builder.pushRaw(`# สร้างโดย Ansible Thai Lab (Static Template — ไม่ใส่รหัสผ่านลงไฟล์)`);
  builder.pushRaw(`# ระบบเป้าหมาย: ${osLabel}`);
  builder.pushBlock(
    0,
    [
      `- name: ${yamlQuote(playName)}`,
      `  hosts: ${hosts}`,
      `  become: ${config.become ? 'true' : 'false'}`,
      `  gather_facts: true`,
    ],
    {
      id: 'play-header',
      category: 'header',
      title: 'ส่วนหัวของ Playbook (Play Header)',
      moduleName: 'play keywords',
      summary: `กำหนดชื่อ Play, กลุ่มเครื่องเป้าหมาย (${hosts}) และ${
        config.become ? 'เปิดสิทธิ์ sudo (become: true)' : 'ไม่ใช้สิทธิ์ sudo'
      } พร้อมเก็บข้อมูลระบบ (gather_facts) เช่น OS และ IP`,
      whyItMatters:
        'become: true ทำให้ Ansible รันงานติดตั้งแพ็กเกจหรือแก้ config ระบบได้ โดยไม่ต้องล็อกอินเป็น root โดยตรง',
      beginnerTip:
        'ถ้ากลุ่มเครื่องใช้ sudo แบบมีรหัสผ่าน ให้ส่งตอนรันด้วย flag --ask-become-pass (-K) แทนการพิมพ์รหัสผ่านลงไฟล์',
    }
  );

  // Collect vars needed by selected tasks
  const varLines: string[] = [];
  const safeUsername = sanitizeLinuxUsername(config.user.username, 'deploy');
  const safeSshKey = sanitizeSshKeyPath(config.user.sshKeyPath, '~/.ssh/id_ed25519.pub');
  const safeDockerUser = sanitizeLinuxUsername(config.docker.dockerUser, safeUsername);
  const safeNginxPort = sanitizePort(config.nginx.port, 80);
  const safeServerName = sanitizeServerName(config.nginx.serverName, '_');
  const safeSshPort = sanitizePort(config.firewall.sshPort, 22);
  const extraPorts = parseExtraPorts(config.firewall.extraPorts);

  if (config.selectedTasks.includes('nginx')) {
    varLines.push(`nginx_http_port: ${safeNginxPort}`);
    varLines.push(`nginx_server_name: ${yamlQuote(safeServerName)}`);
  }
  if (config.selectedTasks.includes('user')) {
    varLines.push(`target_user: ${safeUsername}`);
    varLines.push(`target_user_ssh_pubkey: ${yamlQuote(safeSshKey)}`);
  }
  if (config.selectedTasks.includes('docker') && config.docker.addUserToGroup) {
    varLines.push(`docker_group_user: ${safeDockerUser}`);
  }

  if (varLines.length > 0) {
    builder.pushBlank();
    builder.pushBlock(2, ['vars:', ...varLines.map((l) => `  ${l}`)], {
      id: 'play-vars',
      category: 'vars',
      title: 'ตัวแปรของ Playbook (vars)',
      moduleName: 'vars',
      summary: 'รวมค่าที่อาจเปลี่ยนบ่อย เช่น พอร์ต ชื่อ user และ path ของไฟล์ SSH public key ไว้ที่เดียว',
      whyItMatters:
        'การแยกตัวแปรช่วยให้แก้ไขค่าได้ง่ายขึ้น โดยไม่เก็บข้อมูลความลับหรือรหัสผ่านลงในโค้ด YAML',
      beginnerTip:
        'หากมีตัวแปรที่เป็นความลับในอนาคต ให้แยกไปไว้ในไฟล์ที่เข้ารหัสด้วยคำสั่ง ansible-vault create group_vars/all/vault.yml',
    });
  }

  builder.pushBlank();
  builder.pushRaw('  tasks:');

  if (isEmpty) {
    builder.pushBlock(
      4,
      [
        '- name: กรุณาเลือกอย่างน้อย 1 งานหรือพิมพ์ความต้องการทางด้านซ้าย',
        '  ansible.builtin.debug:',
        '    msg: "ยังไม่มีงานที่เลือกใน Playbook นี้"',
      ],
      {
        id: 'empty-task',
        category: 'task',
        title: 'ยังไม่มีงานที่เลือก',
        moduleName: 'ansible.builtin.debug',
        summary: 'เลือกอย่างน้อยหนึ่งหัวข้อ เช่น ติดตั้ง Nginx, Docker, สร้าง user หรือ Firewall เพื่อสร้าง task จริง',
        whyItMatters: 'ช่วยให้เห็นโครงสร้าง Playbook ที่สมบูรณ์แม้ยังไม่ได้เลือกรายการงาน',
        beginnerTip: 'ลองคลิกเลือก "ติดตั้ง Nginx" หรือพิมพ์ "ติดตั้ง postgresql" ในช่องความต้องการเอง',
      }
    );
  }

  // 1. User creation (put before Docker so docker group user already exists if same user)
  if (config.selectedTasks.includes('user')) {
    collectionsSet.add('ansible.posix');

    builder.pushBlock(
      4,
      [
        '- name: สร้างบัญชีผู้ใช้ (ไม่ฝังรหัสผ่านลง Playbook)',
        '  ansible.builtin.user:',
        '    name: "{{ target_user }}"',
        `    shell: ${config.user.shell}`,
        '    create_home: true',
        '    password: "!"',
        ...(config.user.grantSudo
          ? [
              `    groups: ${config.os === 'ubuntu' ? 'sudo' : 'wheel'}`,
              '    append: true',
            ]
          : []),
        '    state: present',
      ],
      {
        id: 'task-create-user',
        category: 'task',
        title: `สร้าง User "${safeUsername}"`,
        moduleName: 'ansible.builtin.user',
        summary: `สร้างผู้ใช้ ${safeUsername} พร้อม home directory, ล็อกการใช้รหัสผ่าน (password: "!") และ${
          config.user.grantSudo
            ? `เพิ่มเข้ากลุ่ม ${config.os === 'ubuntu' ? 'sudo' : 'wheel'}`
            : 'ไม่เพิ่มสิทธิ์ sudo'
        }`,
        whyItMatters:
          'การใช้ append: true สำคัญมาก เพราะจะเพิ่มกลุ่มใหม่โดยไม่ลบกลุ่มเดิมที่ผู้ใช้นั้นสังกัดอยู่ และการใส่ password: "!" บังคับใช้ SSH key แทนรหัสผ่าน',
        beginnerTip:
          'บน Ubuntu กลุ่มผู้ดูแลชื่อ sudo ส่วนบน Rocky Linux ชื่อ wheel — แอปนี้ปรับให้อัตโนมัติตาม OS ที่เลือก',
      }
    );

    builder.pushBlank();
    builder.pushBlock(
      4,
      [
        '- name: ติดตั้ง SSH Public Key ให้ผู้ใช้ที่สร้างใหม่',
        '  ansible.posix.authorized_key:',
        '    user: "{{ target_user }}"',
        '    state: present',
        `    key: "{{ lookup('file', target_user_ssh_pubkey) }}"`,
      ],
      {
        id: 'task-user-ssh-key',
        category: 'task',
        title: `เพิ่ม SSH Public Key ให้ "${safeUsername}"`,
        moduleName: 'ansible.posix.authorized_key',
        summary: `อ่านไฟล์ public key (${safeSshKey}) จากเครื่องที่รัน Ansible ไปวางใน authorized_keys ของเซิร์ฟเวอร์`,
        whyItMatters:
          'ปลอดภัยกว่าการใช้รหัสผ่านมาก และไม่เอา Private Key (.pem หรือ id_ed25519 ที่ไม่มี .pub) ขึ้นเซิร์ฟเวอร์',
        beginnerTip:
          'ต้องใช้ไฟล์ .pub (Public Key) เท่านั้น! ถ้ายังไม่มีคีย์ ให้รัน ssh-keygen -t ed25519 บนเครื่องของคุณก่อน',
      }
    );

    safetyNotices.push({
      id: 'notice-user-no-password',
      title: 'สร้าง User แบบไม่ใช้รหัสผ่าน',
      detail: `ผู้ใช้ "${safeUsername}" จะล็อกการเข้าสู่ระบบด้วยรหัสผ่าน (password: "!") และใช้ไฟล์ SSH Public Key (${safeSshKey}) แทน หากต้องการรหัสผ่าน sudo ให้ตั้งด้วย passwd บนเครื่องหรือใช้ Ansible Vault`,
    });
  }

  // 2. Nginx
  if (config.selectedTasks.includes('nginx')) {
    builder.pushBlank();
    if (config.os === 'ubuntu') {
      builder.pushBlock(
        4,
        [
          '- name: อัปเดตแคชแพ็กเกจและติดตั้ง Nginx (Ubuntu)',
          '  ansible.builtin.apt:',
          '    name: nginx',
          '    state: present',
          '    update_cache: true',
        ],
        {
          id: 'task-nginx-install',
          category: 'task',
          title: 'ติดตั้ง Nginx (Ubuntu / apt)',
          moduleName: 'ansible.builtin.apt',
          summary: 'อัปเดตรายการแพ็กเกจด้วย update_cache แล้วติดตั้ง Nginx ผ่าน apt',
          whyItMatters:
            'ใช้ state: present เพื่อให้เป็น idempotent — ถ้าระบบมี Nginx อยู่แล้ว Ansible จะข้ามโดยไม่ลงซ้ำ',
          beginnerTip: 'update_cache: true ช่วยแก้ปัญหาติดตั้งไม่ผ่านบนเครื่องใหม่ที่ยังไม่เคยรัน apt update',
        }
      );
    } else {
      builder.pushBlock(
        4,
        [
          '- name: ติดตั้ง Nginx (Rocky Linux)',
          '  ansible.builtin.dnf:',
          '    name: nginx',
          '    state: present',
        ],
        {
          id: 'task-nginx-install',
          category: 'task',
          title: 'ติดตั้ง Nginx (Rocky Linux / dnf)',
          moduleName: 'ansible.builtin.dnf',
          summary: 'ติดตั้งแพ็กเกจ Nginx ผ่านตัวจัดการแพ็กเกจ dnf ของตระกูล Enterprise Linux',
          whyItMatters:
            'Rocky Linux ใช้ dnf แทน apt และ config ของ Nginx ส่วนใหญ่อยู่ภายใต้ /etc/nginx/conf.d/',
          beginnerTip:
            'หากเปลี่ยนพอร์ต Nginx จาก 80 ไปพอร์ตอื่นบน Rocky Linux อาจต้องปรับ SELinux policy ด้วย',
        }
      );
    }

    const confPath =
      config.os === 'ubuntu'
        ? '/etc/nginx/sites-available/app.conf'
        : '/etc/nginx/conf.d/app.conf';

    if (safeNginxPort !== 80 || safeServerName !== '_') {
      builder.pushBlank();
      const confLines = [
        '- name: สร้างไฟล์ตั้งค่า Server Block สำหรับ Nginx',
        '  ansible.builtin.copy:',
        `    dest: ${confPath}`,
        '    mode: "0644"',
        '    content: |',
        '      server {',
        '          listen {{ nginx_http_port }};',
        '          server_name {{ nginx_server_name }};',
        '          root /var/www/html;',
        '          index index.html;',
        '      }',
        '  notify: รีโหลดบริการ Nginx',
      ];
      builder.pushBlock(4, confLines, {
        id: 'task-nginx-config',
        category: 'task',
        title: `ตั้งค่า Nginx (พอร์ต ${safeNginxPort} · ${safeServerName})`,
        moduleName: 'ansible.builtin.copy',
        summary: `เขียนไฟล์ตั้งค่า server block ไปที่ ${confPath} โดยใช้ notify เรียก handler รีโหลดเมื่อไฟล์เปลี่ยนจริงเท่านั้น`,
        whyItMatters: 'การรีโหลดผ่าน handler ช่วยลดการรีโหลดซ้ำโดยไม่จำเป็นและไม่ทำให้การเชื่อมต่อค้างหลุด',
        beginnerTip: 'ในโปรเจกต์ขนาดใหญ่ควรใช้ ansible.builtin.template (.j2) แทน content แบบ inline',
      });

      if (config.os === 'ubuntu') {
        builder.pushBlank();
        builder.pushBlock(
          4,
          [
            '- name: เปิดใช้งานไซต์ Nginx ใน sites-enabled',
            '  ansible.builtin.file:',
            `    src: ${confPath}`,
            '    dest: /etc/nginx/sites-enabled/app.conf',
            '    state: link',
            '  notify: รีโหลดบริการ Nginx',
          ],
          {
            id: 'task-nginx-enable-site',
            category: 'task',
            title: 'เปิดใช้งานไฟล์ไซต์บน Ubuntu',
            moduleName: 'ansible.builtin.file',
            summary: 'สร้าง symbolic link จาก sites-available ไปยัง sites-enabled เพื่อให้ Nginx โหลด config นี้',
            whyItMatters: 'โครงสร้างของ Ubuntu แยกไฟล์ตั้งค่าที่มีอยู่กับไฟล์ที่เปิดใช้งานจริงออกจากกัน',
            beginnerTip: 'บน Rocky Linux ไม่ต้องทำขั้นตอนนี้ เพราะอ่านไฟล์ .conf ใน /etc/nginx/conf.d/ โดยตรง',
          }
        );
      }

      registerHandler({
        name: 'รีโหลดบริการ Nginx',
        lines: [
          '- name: รีโหลดบริการ Nginx',
          '  ansible.builtin.service:',
          '    name: nginx',
          '    state: reloaded',
        ],
        summary: 'รีโหลด config ใหม่ของ Nginx เฉพาะเมื่อมีการแก้ไขไฟล์ตั้งค่า',
        why: 'reloaded อัปเดต config โดยไม่ต้องหยุดบริการเหมือน restarted',
        tip: 'Handler จะทำงานครั้งเดียวตอนจบ Play แม้มีหลาย task เรียก notify ชื่อเดียวกัน',
      });
    }

    if (config.nginx.createSamplePage) {
      builder.pushBlank();
      const webRoot = config.os === 'ubuntu' ? '/var/www/html/index.html' : '/usr/share/nginx/html/index.html';
      builder.pushBlock(
        4,
        [
          '- name: สร้างหน้าเว็บทดสอบเริ่มต้น',
          '  ansible.builtin.copy:',
          `    dest: ${webRoot}`,
          '    mode: "0644"',
          '    content: "<h1>Nginx installed by Ansible Thai Lab</h1>\\n"',
        ],
        {
          id: 'task-nginx-index',
          category: 'task',
          title: 'สร้างหน้าเว็บทดสอบ (index.html)',
          moduleName: 'ansible.builtin.copy',
          summary: `วางไฟล์ HTML ตัวอย่างไว้ที่ ${webRoot} เพื่อให้เปิดเบราว์เซอร์ทดสอบได้ทันที`,
          whyItMatters: `หน้า root เริ่มต้นของ Ubuntu (${'/var/www/html'}) และ Rocky Linux (${'/usr/share/nginx/html'}) อยู่คนละตำแหน่ง`,
          beginnerTip: 'หลังรันเสร็จลองเปิด http://<IP-เซิร์ฟเวอร์> เพื่อตรวจสอบว่า Nginx ตอบกลับปกติ',
        }
      );
    }

    builder.pushBlank();
    builder.pushBlock(
      4,
      [
        '- name: เปิดและเริ่มบริการ Nginx ให้ทำงานตอนบูต',
        '  ansible.builtin.service:',
        '    name: nginx',
        '    state: started',
        '    enabled: true',
      ],
      {
        id: 'task-nginx-service',
        category: 'task',
        title: 'เริ่มบริการ Nginx และตั้งเริ่มอัตโนมัติ',
        moduleName: 'ansible.builtin.service',
        summary: 'สั่งให้ nginx ทำงานอยู่ตอนนี้ (started) และเปิดอัตโนมัติเมื่อรีสตาร์ตเครื่อง (enabled: true)',
        whyItMatters: 'แยกจาก task ติดตั้งชัดเจน ทำให้อ่านง่ายและตรวจสอบสถานะบริการได้ทุกครั้งที่รันซ้ำ',
        beginnerTip: 'ถ้าเครื่องของคุณรีบูตบ่อย ค่า enabled: true จะช่วยไม่ให้เว็บล่มหลังเปิดเครื่องใหม่',
      }
    );
  }

  // 3. Docker
  if (config.selectedTasks.includes('docker')) {
    safetyNotices.push({
      id: 'notice-docker-firewall',
      title: 'พอร์ตของ Docker อาจข้าม Firewall',
      detail: 'พอร์ตที่ publish ด้วย -p จะไม่ถูกบล็อกโดย UFW ตามปกติ หากใช้ภายในเครื่องเท่านั้นให้ผูกกับ 127.0.0.1 เช่น -p 127.0.0.1:8080:80',
    });
    if (config.os === 'ubuntu') {
      builder.pushBlank();
      builder.pushBlock(
        4,
        [
          '- name: ติดตั้งแพ็กเกจพื้นฐานสำหรับเพิ่ม Docker repository',
          '  ansible.builtin.apt:',
          '    name:',
          '      - ca-certificates',
          '      - curl',
          '      - gnupg',
          '    state: present',
          '    update_cache: true',
          '',
          '- name: สร้างโฟลเดอร์เก็บ GPG key ของ Docker',
          '  ansible.builtin.file:',
          '    path: /etc/apt/keyrings',
          '    state: directory',
          '    mode: "0755"',
          '',
          '- name: ดาวน์โหลด Docker official GPG key',
          '  ansible.builtin.get_url:',
          '    url: https://download.docker.com/linux/ubuntu/gpg',
          '    dest: /etc/apt/keyrings/docker.asc',
          '    mode: "0644"',
          '',
          '- name: เพิ่ม Docker apt repository',
          '  ansible.builtin.apt_repository:',
          '    repo: "deb [arch={{ ansible_architecture | replace(\'x86_64\', \'amd64\') | replace(\'aarch64\', \'arm64\') }} signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu {{ ansible_distribution_release }} stable"',
          '    filename: docker',
          '    state: present',
        ],
        {
          id: 'task-docker-repo',
          category: 'task',
          title: 'เพิ่ม Docker Repository (Ubuntu)',
          moduleName: 'ansible.builtin.get_url / apt_repository',
          summary: 'ดาวน์โหลด GPG key เพื่อตรวจสอบความถูกต้องของแพ็กเกจ และเพิ่ม official Docker repo สำหรับ Ubuntu',
          whyItMatters:
            'ใช้ตัวแปรจาก gather_facts (ansible_architecture, ansible_distribution_release) จึงใช้ได้ทั้ง amd64 และ arm64',
          beginnerTip: 'หลีกเลี่ยงการรัน curl | sh จากอินเทอร์เน็ตโดยตรงในงาน production',
        }
      );

      builder.pushBlank();
      const dockerPkgs = ['docker-ce', 'docker-ce-cli', 'containerd.io', 'docker-buildx-plugin'];
      if (config.docker.installComposePlugin) dockerPkgs.push('docker-compose-plugin');
      builder.pushBlock(
        4,
        [
          '- name: ติดตั้ง Docker Engine',
          '  ansible.builtin.apt:',
          '    name:',
          ...dockerPkgs.map((p) => `      - ${p}`),
          '    state: present',
          '    update_cache: true',
        ],
        {
          id: 'task-docker-install',
          category: 'task',
          title: 'ติดตั้ง Docker Engine (Ubuntu)',
          moduleName: 'ansible.builtin.apt',
          summary: `ติดตั้ง Docker Engine${
            config.docker.installComposePlugin ? ' พร้อม docker-compose-plugin (คำสั่ง docker compose)' : ''
          }`,
          whyItMatters: 'ได้ Docker เวอร์ชันล่าสุดจากผู้พัฒนาโดยตรง ไม่ใช่แพ็กเกจ docker.io รุ่นเก่า',
          beginnerTip: 'หลังติดตั้งเสร็จทดสอบด้วยคำสั่ง docker --version และ docker compose version',
        }
      );
    } else {
      builder.pushBlank();
      builder.pushBlock(
        4,
        [
          '- name: ติดตั้ง dnf-plugins-core',
          '  ansible.builtin.dnf:',
          '    name: dnf-plugins-core',
          '    state: present',
          '',
          '- name: เพิ่ม Docker official repository (Rocky Linux)',
          '  ansible.builtin.get_url:',
          '    url: https://download.docker.com/linux/rhel/docker-ce.repo',
          '    dest: /etc/yum.repos.d/docker-ce.repo',
          '    mode: "0644"',
        ],
        {
          id: 'task-docker-repo',
          category: 'task',
          title: 'เพิ่ม Docker Repository (Rocky Linux)',
          moduleName: 'ansible.builtin.get_url',
          summary: 'ติดตั้ง dnf-plugins-core และดาวน์โหลดไฟล์ docker-ce.repo สำหรับตระกูล RHEL/Rocky Linux',
          whyItMatters: 'การใช้ get_url ดาวน์โหลดไฟล์ repo ทำให้รันซ้ำได้ปลอดภัยและไม่ต้องพึ่ง shell script',
          beginnerTip: 'Rocky Linux 9 ใช้ repo ตัวเดียวกับ RHEL 9 ได้อย่างสมบูรณ์',
        }
      );

      builder.pushBlank();
      const dockerPkgs = ['docker-ce', 'docker-ce-cli', 'containerd.io', 'docker-buildx-plugin'];
      if (config.docker.installComposePlugin) dockerPkgs.push('docker-compose-plugin');
      builder.pushBlock(
        4,
        [
          '- name: ติดตั้ง Docker Engine',
          '  ansible.builtin.dnf:',
          '    name:',
          ...dockerPkgs.map((p) => `      - ${p}`),
          '    state: present',
        ],
        {
          id: 'task-docker-install',
          category: 'task',
          title: 'ติดตั้ง Docker Engine (Rocky Linux)',
          moduleName: 'ansible.builtin.dnf',
          summary: `ติดตั้ง Docker Engine${
            config.docker.installComposePlugin ? ' พร้อม docker-compose-plugin' : ''
          } ผ่าน dnf`,
          whyItMatters: 'จัดการ dependency ทั้ง containerd และ buildx ให้ครบในขั้นตอนเดียว',
          beginnerTip: 'ถ้าเครื่องมี Podman ที่ชนกันอยู่ให้ตรวจก่อนรันในสภาพแวดล้อมทดสอบ',
        }
      );
    }

    builder.pushBlank();
    builder.pushBlock(
      4,
      [
        '- name: เปิดและเริ่มบริการ Docker',
        '  ansible.builtin.service:',
        '    name: docker',
        '    state: started',
        '    enabled: true',
      ],
      {
        id: 'task-docker-service',
        category: 'task',
        title: 'เริ่มบริการ Docker',
        moduleName: 'ansible.builtin.service',
        summary: 'เปิด Docker daemon และตั้งให้เริ่มทำงานอัตโนมัติเมื่อเครื่องบูต',
        whyItMatters: 'ทำให้ container ที่ตั้ง restart policy ไว้สามารถกลับมาทำงานเองหลังรีสตาร์ตเครื่องได้',
        beginnerTip: 'ตรวจสอบสถานะได้ด้วย systemctl status docker',
      }
    );

    if (config.docker.addUserToGroup) {
      builder.pushBlank();
      builder.pushBlock(
        4,
        [
          '- name: เพิ่มผู้ใช้เข้ากลุ่ม docker',
          '  ansible.builtin.user:',
          '    name: "{{ docker_group_user }}"',
          '    groups: docker',
          '    append: true',
        ],
        {
          id: 'task-docker-group',
          category: 'task',
          title: `เพิ่ม "${safeDockerUser}" เข้ากลุ่ม docker`,
          moduleName: 'ansible.builtin.user',
          summary: `อนุญาตให้ ${safeDockerUser} รันคำสั่ง docker ได้โดยไม่ต้องพิมพ์ sudo นำหน้า`,
          whyItMatters: 'ต้องมี append: true เพื่อไม่ให้สิทธิ์ sudo หรือกลุ่มอื่นของ user หายไป',
          beginnerTip: 'หลังรันเสร็จ user ต้อง logout แล้ว login ใหม่ เพื่อให้สิทธิ์กลุ่มใหม่มีผล',
        }
      );
      safetyNotices.push({
        id: 'notice-docker-group',
        title: 'ข้อควรรู้เรื่องกลุ่ม docker',
        detail: `การเพิ่มผู้ใช้ "${safeDockerUser}" เข้ากลุ่ม docker เทียบเท่าการให้สิทธิ์ระดับ root บนเครื่องนั้น ควรเพิ่มเฉพาะผู้ใช้ที่ไว้วางใจได้`,
      });
    }
  }

  // 4. Firewall
  if (config.selectedTasks.includes('firewall')) {
    const allowedPorts: {port: number; label: string}[] = [
      {port: safeSshPort, label: 'SSH'},
    ];
    if (config.firewall.allowHttp) allowedPorts.push({port: 80, label: 'HTTP'});
    if (config.firewall.allowHttps) allowedPorts.push({port: 443, label: 'HTTPS'});
    for (const p of extraPorts) {
      if (!allowedPorts.some((existing) => existing.port === p)) {
        allowedPorts.push({port: p, label: 'กำหนดเอง'});
      }
    }

    if (config.os === 'ubuntu') {
      collectionsSet.add('community.general');
      builder.pushBlank();
      const ufwLines: string[] = [
        '- name: ติดตั้ง UFW',
        '  ansible.builtin.apt:',
        '    name: ufw',
        '    state: present',
      ];
      for (const item of allowedPorts) {
        ufwLines.push('');
        ufwLines.push(`- name: อนุญาตพอร์ต ${item.port}/tcp (${item.label}) ก่อนเปิด Firewall`);
        ufwLines.push('  community.general.ufw:');
        ufwLines.push('    rule: allow');
        ufwLines.push(`    port: "${item.port}"`);
        ufwLines.push('    proto: tcp');
      }
      ufwLines.push('');
      ufwLines.push('- name: เปิดใช้งาน UFW โดยบล็อกขาเข้าอื่นทั้งหมด');
      ufwLines.push('  community.general.ufw:');
      ufwLines.push('    state: enabled');
      ufwLines.push('    default: deny');
      ufwLines.push('    direction: incoming');

      builder.pushBlock(4, ufwLines, {
        id: 'task-firewall',
        category: 'task',
        title: `ตั้งค่า UFW Firewall (เปิด ${allowedPorts.map((p) => p.port).join(', ')})`,
        moduleName: 'community.general.ufw',
        summary: `อนุญาตพอร์ต SSH (${safeSshPort}) เป็นอันดับแรก ตามด้วย ${
          allowedPorts.length > 1 ? allowedPorts.slice(1).map((p) => p.port).join(', ') : 'ไม่มีพอร์ตอื่น'
        } แล้วค่อยเปิดใช้งาน UFW แบบ deny incoming`,
        whyItMatters:
          'ลำดับสำคัญที่สุด! ต้อง allow พอร์ต SSH ก่อนสั่ง state: enabled เสมอ เพื่อไม่ให้ถูกตัดขาดจากเซิร์ฟเวอร์',
        beginnerTip: 'ต้องมี collection community.general ก่อนรัน (ติดตั้งด้วยคำสั่งในแท็บวิธีรัน)',
      });
    } else {
      collectionsSet.add('ansible.posix');
      builder.pushBlank();
      const fwLines: string[] = [
        '- name: ติดตั้งและเปิดบริการ firewalld (Rocky Linux)',
        '  ansible.builtin.dnf:',
        '    name: firewalld',
        '    state: present',
        '',
        '- name: เริ่มบริการ firewalld',
        '  ansible.builtin.service:',
        '    name: firewalld',
        '    state: started',
        '    enabled: true',
      ];
      for (const item of allowedPorts) {
        fwLines.push('');
        fwLines.push(`- name: อนุญาตพอร์ต ${item.port}/tcp (${item.label})`);
        fwLines.push('  ansible.posix.firewalld:');
        fwLines.push(`    port: ${item.port}/tcp`);
        fwLines.push('    permanent: true');
        fwLines.push('    immediate: true');
        fwLines.push('    state: enabled');
      }
      builder.pushBlock(4, fwLines, {
        id: 'task-firewall',
        category: 'task',
        title: `ตั้งค่า firewalld (เปิด ${allowedPorts.map((p) => p.port).join(', ')})`,
        moduleName: 'ansible.posix.firewalld',
        summary: `เปิดบริการ firewalld และอนุญาตพอร์ต ${allowedPorts
          .map((p) => `${p.port}/tcp`)
          .join(', ')} ทั้งทันทีและถาวร`,
        whyItMatters:
          'permanent: true ทำให้กติกายังอยู่หลังรีบูต ส่วน immediate: true ทำให้มีผลทันทีโดยไม่ต้องสั่ง reload เพิ่ม',
        beginnerTip: 'ต้องมี collection ansible.posix ก่อนรัน (ดูคำสั่งติดตั้งในแท็บวิธีรัน)',
      });
    }
  }

  // 5. Custom requirement blocks
  for (const block of customBlocks) {
    if (block.collections) {
      for (const col of block.collections) collectionsSet.add(col);
    }
    if (block.safetyNotice) {
      safetyNotices.push(block.safetyNotice);
    }
    if (block.handlerName && block.handlerLines) {
      registerHandler({
        name: block.handlerName,
        lines: block.handlerLines,
        summary: `รีสตาร์ตบริการเมื่อมีการแก้ไขไฟล์ตั้งค่า`,
        why: 'ใช้ handler เพื่อให้รีสตาร์ตเฉพาะตอนไฟล์เปลี่ยนแปลงจริง',
        tip: 'ควรรันด้วย --check --diff เพื่อดูการเปลี่ยนแปลงก่อนรันจริง',
      });
    }

    builder.pushBlank();
    builder.pushBlock(4, block.lines, {
      id: block.id,
      category: 'custom',
      title: `งานเพิ่มเติม: ${block.title}`,
      moduleName: block.moduleName,
      summary: block.summary,
      whyItMatters: block.whyItMatters,
      beginnerTip: block.beginnerTip,
    });
  }

  // Handlers section
  if (handlers.length > 0) {
    builder.pushBlank();
    builder.pushRaw('  handlers:');
    for (const h of handlers) {
      builder.pushBlock(4, h.lines, {
        id: `handler-${h.name}`,
        category: 'handler',
        title: `Handler: ${h.name}`,
        moduleName: 'ansible.builtin.service',
        summary: h.summary,
        whyItMatters: h.why,
        beginnerTip: h.tip,
      });
    }
  }

  const requiredCollections = Array.from(collectionsSet).sort();
  const yaml = `${builder.lines.join('\n')}\n`;

  const inventoryTemplate = [
    `# inventory.ini — ตัวอย่างไฟล์รายการเซิร์ฟเวอร์ (ไม่ใส่รหัสผ่านในไฟล์นี้)`,
    `[${hosts === 'all' ? 'servers' : hosts}]`,
    `server01 ansible_host=203.0.113.10 ansible_user=${
      config.selectedTasks.includes('user') ? safeUsername : 'ubuntu'
    } ansible_ssh_private_key_file=~/.ssh/id_ed25519`,
    ``,
    `# หมายเหตุ: หากใช้ Rocky Linux ให้เปลี่ยน ansible_user เป็น rocky หรือผู้ใช้ที่มี SSH key`,
  ].join('\n');

  const installCollections =
    requiredCollections.length > 0
      ? `ansible-galaxy collection install ${requiredCollections.join(' ')}`
      : null;

  return {
    yaml,
    lines: builder.lines,
    filename,
    sections: builder.sections,
    secretWarnings,
    safetyNotices,
    requiredCollections,
    inventoryTemplate,
    runCommands: {
      installCollections,
      syntaxCheck: `ansible-playbook -i inventory.ini ${filename} --syntax-check`,
      dryRun: `ansible-playbook -i inventory.ini ${filename} --check --diff -K`,
      apply: `ansible-playbook -i inventory.ini ${filename} -K`,
    },
    customMatchedLabels: customBlocks.map((b) => b.label),
    isEmpty,
  };
}
