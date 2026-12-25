import type {CustomTaskBlock, TargetOS} from './types';
import {yamlQuote} from './security';

function pkgModule(os: TargetOS): string {
  return os === 'ubuntu' ? 'ansible.builtin.apt' : 'ansible.builtin.dnf';
}

function buildInstallTask(
  os: TargetOS,
  name: string,
  packages: string[],
  updateCache = true
): string[] {
  if (os === 'ubuntu') {
    const lines = [
      `- name: ${name}`,
      `  ansible.builtin.apt:`,
      `    name:`,
      ...packages.map((p) => `      - ${p}`),
      `    state: present`,
    ];
    if (updateCache) {
      lines.push(`    update_cache: true`);
    }
    return lines;
  }
  return [
    `- name: ${name}`,
    `  ansible.builtin.dnf:`,
    `    name:`,
    ...packages.map((p) => `      - ${p}`),
    `    state: present`,
  ];
}

function buildPortTask(os: TargetOS, port: number, proto: 'tcp' | 'udp' = 'tcp'): string[] {
  if (os === 'ubuntu') {
    return [
      `- name: เปิดพอร์ต ${port}/${proto} บน UFW`,
      `  community.general.ufw:`,
      `    rule: allow`,
      `    port: "${port}"`,
      `    proto: ${proto}`,
    ];
  }
  return [
    `- name: เปิดพอร์ต ${port}/${proto} บน firewalld`,
    `  ansible.posix.firewalld:`,
    `    port: ${port}/${proto}`,
    `    permanent: true`,
    `    immediate: true`,
    `    state: enabled`,
  ];
}

function detectTimezone(text: string): string {
  const tzMatch = text.match(/\b([A-Za-z]+\/[A-Za-z_]+)\b/);
  if (tzMatch) return tzMatch[1];
  return 'Asia/Bangkok';
}

function detectNodeMajor(text: string): string {
  const match = text.match(/node(?:\.?js)?\s*(?:v|version)?\s*(18|20|22|24)\b/i);
  return match ? match[1] : '20';
}

function detectDirectoryPaths(text: string): string[] {
  const matches = text.match(/(?:^|\s)(\/[a-zA-Z0-9._/-]{2,60})/g) ?? [];
  const paths: string[] = [];
  const seen = new Set<string>();
  for (const raw of matches) {
    const cleaned = raw.trim().replace(/[.,;:'"]+$/, '');
    if (!seen.has(cleaned) && !cleaned.startsWith('//') && cleaned !== '/etc/ssh/sshd_config') {
      seen.add(cleaned);
      paths.push(cleaned);
    }
  }
  return paths.slice(0, 3);
}

function detectRequestedPorts(text: string): number[] {
  const results: number[] = [];
  const seen = new Set<number>();
  const regex = /(?:port|พอร์ต)\s*(?:tcp|udp)?\s*[:=]?\s*(\d{1,5})/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const num = Number(match[1]);
    if (num >= 1 && num <= 65535 && !seen.has(num)) {
      seen.add(num);
      results.push(num);
    }
  }
  return results.slice(0, 5);
}

function detectCommonCliTools(text: string): string[] {
  const catalog = ['git', 'curl', 'wget', 'vim', 'nano', 'htop', 'unzip', 'jq', 'tree', 'tmux'];
  const lower = text.toLowerCase();
  return catalog.filter((tool) => new RegExp(`\\b${tool}\\b`, 'i').test(lower));
}

export function parseCustomRequirement(rawSanitizedText: string, os: TargetOS): CustomTaskBlock[] {
  const text = rawSanitizedText.trim();
  if (!text) return [];

  const lower = text.toLowerCase();
  const blocks: CustomTaskBlock[] = [];
  const matchedSomething = () => blocks.length > 0;

  // PostgreSQL
  if (/\b(postgres|postgresql|psql)\b/i.test(lower) || text.includes('โพสต์เกรส')) {
    const packages =
      os === 'ubuntu' ? ['postgresql', 'postgresql-contrib'] : ['postgresql-server', 'postgresql-contrib'];
    const serviceName = 'postgresql';
    const lines = [
      ...buildInstallTask(os, 'ติดตั้ง PostgreSQL', packages),
      ...(os === 'rocky'
        ? [
            ``,
            `- name: เตรียมฐานข้อมูลเริ่มต้น PostgreSQL (Rocky Linux)`,
            `  ansible.builtin.command: postgresql-setup --initdb`,
            `  args:`,
            `    creates: /var/lib/pgsql/data/PG_VERSION`,
          ]
        : []),
      ``,
      `- name: เปิดและเริ่มบริการ PostgreSQL`,
      `  ansible.builtin.service:`,
      `    name: ${serviceName}`,
      `    state: started`,
      `    enabled: true`,
    ];

    blocks.push({
      id: 'custom-postgresql',
      label: 'PostgreSQL',
      title: 'ติดตั้งและเปิดใช้งาน PostgreSQL',
      moduleName: `${pkgModule(os)} / ansible.builtin.service`,
      lines,
      summary:
        os === 'ubuntu'
          ? 'ติดตั้ง PostgreSQL พร้อม contrib package และสั่งเปิด service อัตโนมัติตอนบูต'
          : 'ติดตั้ง PostgreSQL, initialize database cluster ครั้งแรก (ใช้ creates กันรันซ้ำ) และเปิด service',
      whyItMatters:
        'ไม่ใส่รหัสผ่านฐานข้อมูลไว้ในไฟล์ Playbook โดย default PostgreSQL จะใช้ peer authentication ในเครื่อง',
      beginnerTip:
        'หากต้องตั้งรหัสผ่านให้ DB user ในงานจริง ให้เก็บไว้ใน Ansible Vault แล้วอ้างอิงผ่านตัวแปร เช่น {{ vault_db_password }}',
      safetyNotice: {
        id: 'notice-postgresql-vault',
        title: 'PostgreSQL ไม่มีการฝังรหัสผ่าน',
        detail: 'เทมเพลตนี้ไม่กำหนดรหัสผ่าน DB ลงไฟล์ หากต้องการสร้าง DB user ให้ใช้ Ansible Vault เก็บรหัสผ่านแยกต่างหาก',
      },
    });
  }

  // MariaDB / MySQL
  if (/\b(mysql|mariadb)\b/i.test(lower)) {
    const isMaria = /mariadb/i.test(lower) || os === 'rocky';
    const pkg = isMaria ? 'mariadb-server' : 'mysql-server';
    const svc = isMaria ? 'mariadb' : 'mysql';
    blocks.push({
      id: 'custom-db',
      label: isMaria ? 'MariaDB' : 'MySQL',
      title: `ติดตั้งและเปิดใช้งาน ${isMaria ? 'MariaDB' : 'MySQL'}`,
      moduleName: `${pkgModule(os)} / ansible.builtin.service`,
      lines: [
        ...buildInstallTask(os, `ติดตั้ง ${isMaria ? 'MariaDB' : 'MySQL'}`, [pkg]),
        ``,
        `- name: เปิดและเริ่มบริการ ${svc}`,
        `  ansible.builtin.service:`,
        `    name: ${svc}`,
        `    state: started`,
        `    enabled: true`,
      ],
      summary: `ติดตั้งแพ็กเกจ ${pkg} และเปิดบริการ ${svc} ให้ทำงานและเริ่มเองเมื่อรีบูตเครื่อง`,
      whyItMatters: 'หลีกเลี่ยงการส่งรหัสผ่าน root ผ่าน command line หรือไฟล์ YAML โดยตรง',
      beginnerTip: 'หลังรันเสร็จสามารถตั้งค่าความปลอดภัยผ่าน ansible-vault หรือรัน mysql_secure_installation บนเซิร์ฟเวอร์',
    });
  }

  // Redis
  if (/\bredis\b/i.test(lower)) {
    const pkg = os === 'ubuntu' ? 'redis-server' : 'redis';
    const svc = os === 'ubuntu' ? 'redis-server' : 'redis';
    blocks.push({
      id: 'custom-redis',
      label: 'Redis',
      title: 'ติดตั้งและเปิดใช้งาน Redis',
      moduleName: `${pkgModule(os)} / ansible.builtin.service`,
      lines: [
        ...buildInstallTask(os, 'ติดตั้ง Redis', [pkg]),
        ``,
        `- name: เปิดและเริ่มบริการ Redis`,
        `  ansible.builtin.service:`,
        `    name: ${svc}`,
        `    state: started`,
        `    enabled: true`,
      ],
      summary: `ติดตั้ง ${pkg} และเปิดบริการให้รับการเชื่อมต่อจาก localhost โดยค่าเริ่มต้น`,
      whyItMatters: 'การผูกกับ localhost (127.0.0.1) ช่วยป้องกันไม่ให้ฐานข้อมูล cache ถูกเข้าถึงจากอินเทอร์เน็ตโดยไม่ตั้งใจ',
      beginnerTip: 'หากต้องเปิดให้เครื่องอื่นเชื่อมต่อ ควรใช้ private network และตั้งรหัสผ่านผ่าน Ansible Vault',
    });
  }

  // Node.js / npm / pm2
  if (/\b(node|nodejs|node\.js|npm|pm2)\b/i.test(lower)) {
    const major = detectNodeMajor(text);
    const installPm2 = /\bpm2\b/i.test(lower);
    const setupUrl =
      os === 'ubuntu'
        ? `https://deb.nodesource.com/setup_${major}.x`
        : `https://rpm.nodesource.com/setup_${major}.x`;
    const lines = [
      ...buildInstallTask(os, 'ติดตั้ง curl และเครื่องมือพื้นฐานสำหรับ Node.js', ['curl', 'ca-certificates']),
      ``,
      `- name: เพิ่ม NodeSource repository เวอร์ชัน ${major}.x`,
      `  ansible.builtin.shell: curl -fsSL ${setupUrl} | bash -`,
      `  args:`,
      `    creates: ${os === 'ubuntu' ? '/etc/apt/sources.list.d/nodesource.list' : '/etc/yum.repos.d/nodesource-el9.repo'}`,
      ``,
      ...buildInstallTask(os, 'ติดตั้ง Node.js', ['nodejs'], os === 'ubuntu'),
      ...(installPm2
        ? [
            ``,
            `- name: ติดตั้ง PM2 แบบ global`,
            `  community.general.npm:`,
            `    name: pm2`,
            `    global: true`,
            `    state: present`,
          ]
        : []),
    ];
    blocks.push({
      id: 'custom-nodejs',
      label: `Node.js ${major}${installPm2 ? ' + PM2' : ''}`,
      title: `ติดตั้ง Node.js ${major}.x${installPm2 ? ' และ PM2' : ''}`,
      moduleName: `${pkgModule(os)} / ansible.builtin.shell`,
      lines,
      summary: `เพิ่ม NodeSource repository สำหรับ Node.js ${major}.x แล้วติดตั้ง Node.js${installPm2 ? ' พร้อม PM2' : ''} โดยใช้ creates ป้องกันการเพิ่ม repo ซ้ำ`,
      whyItMatters: 'แพ็กเกจ Node.js ใน repo มาตรฐานของ OS มักเป็นเวอร์ชันเก่า การใช้ NodeSource จะได้ LTS ที่ใหม่กว่า',
      beginnerTip: 'ถ้าใช้ community.general.npm ให้ติดตั้ง collection community.general ก่อนรัน playbook',
      collections: installPm2 ? ['community.general'] : undefined,
    });
  }

  // Python 3
  if (/\b(python|python3|pip|venv)\b/i.test(lower)) {
    const packages =
      os === 'ubuntu' ? ['python3', 'python3-pip', 'python3-venv'] : ['python3', 'python3-pip'];
    blocks.push({
      id: 'custom-python',
      label: 'Python 3',
      title: 'ติดตั้ง Python 3 และ pip',
      moduleName: pkgModule(os),
      lines: buildInstallTask(os, 'ติดตั้ง Python 3 และเครื่องมือจัดการแพ็กเกจ', packages),
      summary: 'ติดตั้ง Python 3 พร้อม pip สำหรับสร้างและรันโปรเจกต์ Python',
      whyItMatters: 'บน Ubuntu มีแพ็กเกจ python3-venv แยกต่างหาก จึงควรติดตั้งไว้พร้อมกันเพื่อใช้ virtual environment',
      beginnerTip: 'หลีกเลี่ยงการใช้ sudo pip install โดยตรงกับระบบ แนะนำให้สร้าง virtualenv แทน',
    });
  }

  // Certbot / SSL / HTTPS
  if (/\b(certbot|letsencrypt|let's encrypt|ssl|https)\b/i.test(lower)) {
    const packages =
      os === 'ubuntu' ? ['certbot', 'python3-certbot-nginx'] : ['epel-release', 'certbot', 'python3-certbot-nginx'];
    blocks.push({
      id: 'custom-certbot',
      label: 'Certbot HTTPS',
      title: 'ติดตั้ง Certbot สำหรับ HTTPS',
      moduleName: pkgModule(os),
      lines: buildInstallTask(os, 'ติดตั้ง Certbot และปลั๊กอิน Nginx', packages),
      summary: 'ติดตั้งเครื่องมือขอใบรับรอง SSL/TLS ฟรีจาก Let’s Encrypt สำหรับใช้กับ Nginx',
      whyItMatters: 'Rocky Linux ต้องมี epel-release เพื่อเข้าถึงแพ็กเกจ Certbot ส่วน Ubuntu มีอยู่ใน repo หลักอยู่แล้ว',
      beginnerTip: 'ตรวจสอบให้แน่ใจว่าโดเมนชี้ IP มาที่เซิร์ฟเวอร์และเปิดพอร์ต 80 กับ 443 ใน firewall แล้วก่อนรัน certbot',
    });
  }

  // Fail2ban
  if (/\bfail2ban\b/i.test(lower)) {
    const lines = [
      ...(os === 'rocky' ? [...buildInstallTask(os, 'เปิดใช้งาน EPEL repository', ['epel-release']), ``] : []),
      ...buildInstallTask(os, 'ติดตั้ง Fail2ban', ['fail2ban']),
      ``,
      `- name: เปิดและเริ่มบริการ Fail2ban`,
      `  ansible.builtin.service:`,
      `    name: fail2ban`,
      `    state: started`,
      `    enabled: true`,
    ];
    blocks.push({
      id: 'custom-fail2ban',
      label: 'Fail2ban',
      title: 'ติดตั้งและเปิดใช้งาน Fail2ban',
      moduleName: `${pkgModule(os)} / ansible.builtin.service`,
      lines,
      summary: 'ติดตั้ง Fail2ban เพื่อตรวจจับและบล็อก IP ที่พยายามเดารหัสผ่าน SSH ซ้ำ ๆ',
      whyItMatters: 'เป็นเกราะเสริมพื้นฐานที่ช่วยให้เซิร์ฟเวอร์ที่เปิดอินเทอร์เน็ตปลอดภัยขึ้นอย่างชัดเจน',
      beginnerTip: 'ปรับค่า jail.local แยกจาก jail.conf เสมอ เพื่อไม่ให้ค่าถูกเขียนทับเวลาอัปเดตแพ็กเกจ',
    });
  }

  // Timezone
  if (
    /\b(timezone|asia\/bangkok|tzdata|time zone)\b/i.test(lower) ||
    text.includes('เวลา') ||
    text.includes('ไทม์โซน') ||
    text.includes('ประเทศไทย')
  ) {
    const tz = detectTimezone(text);
    blocks.push({
      id: 'custom-timezone',
      label: `Timezone (${tz})`,
      title: `ตั้งค่า Timezone เป็น ${tz}`,
      moduleName: 'community.general.timezone',
      lines: [
        `- name: ตั้งค่า Timezone ของระบบเป็น ${tz}`,
        `  community.general.timezone:`,
        `    name: ${tz}`,
      ],
      summary: `เปลี่ยนเขตเวลาของเซิร์ฟเวอร์เป็น ${tz} เพื่อให้ log และ cron job ตรงตามเวลาที่ต้องการ`,
      whyItMatters: 'โมดูล timezone เป็นแบบ idempotent หากเครื่องตั้งเป็นเขตเวลานี้แล้ว Ansible จะไม่เปลี่ยนแปลงอะไร',
      beginnerTip: 'ตรวจสอบว่าได้ติดตั้ง collection community.general หรือยังก่อนรัน',
      collections: ['community.general'],
    });
  }

  // SSH Hardening
  if (
    /\b(ssh\s*harden|permitrootlogin|passwordauthentication|disable root|root login)\b/i.test(lower) ||
    text.includes('ปิด root') ||
    text.includes('ปิด login ด้วยรหัสผ่าน')
  ) {
    const sshService = os === 'ubuntu' ? 'ssh' : 'sshd';
    blocks.push({
      id: 'custom-ssh-hardening',
      label: 'SSH Hardening',
      title: 'ปิด Root Login และ Password Authentication บน SSH',
      moduleName: 'ansible.builtin.lineinfile',
      lines: [
        `- name: ปิดการเข้าสู่ระบบด้วย root ผ่าน SSH`,
        `  ansible.builtin.lineinfile:`,
        `    path: /etc/ssh/sshd_config`,
        `    regexp: "^#?PermitRootLogin"`,
        `    line: "PermitRootLogin no"`,
        `    validate: "sshd -t -f %s"`,
        `  notify: รีสตาร์ตบริการ ${sshService}`,
        ``,
        `- name: ปิดการเข้าสู่ระบบด้วยรหัสผ่านผ่าน SSH (บังคับใช้ SSH Key)`,
        `  ansible.builtin.lineinfile:`,
        `    path: /etc/ssh/sshd_config`,
        `    regexp: "^#?PasswordAuthentication"`,
        `    line: "PasswordAuthentication no"`,
        `    validate: "sshd -t -f %s"`,
        `  notify: รีสตาร์ตบริการ ${sshService}`,
      ],
      summary: 'แก้ไข sshd_config ให้ปิด root login และปิดการล็อกอินด้วยรหัสผ่าน พร้อม validate config ก่อนรีสตาร์ต',
      whyItMatters: 'พารามิเตอร์ validate: "sshd -t -f %s" ช่วยป้องกันไม่ให้ config ที่พิมพ์ผิดทำให้คุณเข้าเครื่องไม่ได้',
      beginnerTip: 'ทดสอบล็อกอินด้วย user ปกติ + SSH Key ในหน้าต่าง terminal ใหม่ให้ผ่านก่อนปิดหน้าต่างเดิมเสมอ',
      collections: undefined,
      handlerName: `รีสตาร์ตบริการ ${sshService}`,
      handlerLines: [
        `- name: รีสตาร์ตบริการ ${sshService}`,
        `  ansible.builtin.service:`,
        `    name: ${sshService}`,
        `    state: restarted`,
      ],
      safetyNotice: {
        id: 'notice-ssh-hardening',
        title: 'ข้อควรระวังก่อนปิด SSH Password Login',
        detail: 'ต้องแน่ใจว่าได้สร้าง user ที่มีสิทธิ์ sudo และวาง SSH Public Key ใช้งานได้จริงแล้ว เพื่อป้องกันการถูกล็อกออกจากเซิร์ฟเวอร์',
      },
    });
  }

  // CLI tools
  const cliTools = detectCommonCliTools(text);
  if (cliTools.length > 0 && !blocks.some((b) => b.id === 'custom-nodejs' && cliTools.every((t) => t === 'curl'))) {
    blocks.push({
      id: 'custom-cli-tools',
      label: `เครื่องมือพื้นฐาน (${cliTools.join(', ')})`,
      title: `ติดตั้งเครื่องมือ CLI (${cliTools.join(', ')})`,
      moduleName: pkgModule(os),
      lines: buildInstallTask(os, `ติดตั้งเครื่องมือพื้นฐาน: ${cliTools.join(', ')}`, cliTools),
      summary: `ติดตั้งโปรแกรมคำสั่งที่ใช้บ่อย (${cliTools.join(', ')}) ใน task เดียว`,
      whyItMatters: 'การรวมแพ็กเกจเป็น list เดียวช่วยให้ Ansible ทำงานเร็วกว่าการแยก task ทีละโปรแกรม',
      beginnerTip: 'สามารถเพิ่มหรือลบชื่อแพ็กเกจใน list name: ได้ตามต้องการ',
    });
  }

  // Custom directories
  const dirPaths = detectDirectoryPaths(text);
  if (dirPaths.length > 0) {
    const lines = dirPaths.flatMap((dirPath, index) => {
      const task = [
        `- name: สร้างโฟลเดอร์ ${dirPath}`,
        `  ansible.builtin.file:`,
        `    path: ${yamlQuote(dirPath)}`,
        `    state: directory`,
        `    mode: "0755"`,
      ];
      return index === 0 ? task : ['', ...task];
    });
    blocks.push({
      id: 'custom-dirs',
      label: `สร้างโฟลเดอร์ (${dirPaths.join(', ')})`,
      title: `สร้างโฟลเดอร์ที่ระบุ`,
      moduleName: 'ansible.builtin.file',
      lines,
      summary: `สร้างโฟลเดอร์ ${dirPaths.join(', ')} พร้อมกำหนดสิทธิ์ 0755`,
      whyItMatters: 'ansible.builtin.file จะสร้างโฟลเดอร์ให้เฉพาะเมื่อยังไม่มี และคงสิทธิ์เดิมไว้เมื่อรันซ้ำ',
      beginnerTip: 'เพิ่ม owner และ group ได้หากต้องการให้แอปหรือ web server เป็นเจ้าของโฟลเดอร์',
    });
  }

  // Custom ports
  const reqPorts = detectRequestedPorts(text);
  if (reqPorts.length > 0) {
    const lines = reqPorts.flatMap((port, index) => {
      const task = buildPortTask(os, port, 'tcp');
      return index === 0 ? task : ['', ...task];
    });
    blocks.push({
      id: 'custom-ports',
      label: `เปิดพอร์ต (${reqPorts.join(', ')})`,
      title: `เปิดพอร์ตเพิ่มเติมใน Firewall`,
      moduleName: os === 'ubuntu' ? 'community.general.ufw' : 'ansible.posix.firewalld',
      lines,
      summary: `อนุญาตการเชื่อมต่อ TCP สำหรับพอร์ต ${reqPorts.join(', ')}`,
      whyItMatters: `เลือกใช้ ${os === 'ubuntu' ? 'UFW' : 'firewalld'} ให้ตรงกับระบบปฏิบัติการที่เลือกอัตโนมัติ`,
      beginnerTip: 'เปิดเฉพาะพอร์ตที่จำเป็นต้องใช้จริง และอย่าลืมเปิดพอร์ต SSH ไว้เสมอ',
      collections: [os === 'ubuntu' ? 'community.general' : 'ansible.posix'],
    });
  }

  // Fallback generic starter template if nothing matched
  if (!matchedSomething()) {
    const shortNote = text.replace(/[\r\n]+/g, ' ').slice(0, 120);
    blocks.push({
      id: 'custom-starter',
      label: 'เทมเพลตเริ่มต้น (กำหนดเอง)',
      title: 'โครงร่างงานตามความต้องการที่พิมพ์เอง',
      moduleName: 'ansible.builtin.debug',
      lines: [
        `- name: หมายเหตุสำหรับงานที่กำหนดเอง`,
        `  ansible.builtin.debug:`,
        `    msg: ${yamlQuote(`ต้องปรับแต่ง task นี้เพิ่มเติมสำหรับ: ${shortNote}`)}`,
        `# ตัวอย่าง: แทนที่ task ด้านบนด้วยโมดูล ${pkgModule(os)} เพื่อติดตั้งแพ็กเกจ`,
        `# - name: ติดตั้งแพ็กเกจที่ต้องการ`,
        `#   ${pkgModule(os)}:`,
        `#     name: your-package-name`,
        `#     state: present`,
      ],
      summary:
        'ระบบไม่พบเทมเพลตสำเร็จรูปที่ตรงกับข้อความนี้โดยตรง จึงสร้างโครงร่าง Task ที่ปลอดภัยไว้ให้ปรับแต่งต่อ',
      whyItMatters:
        'ใช้ debug module เพื่อให้ไฟล์ YAML รันตรวจสอบ syntax ผ่านทันที และไม่แอบใส่คำสั่งที่ไม่ปลอดภัยหรือรหัสผ่าน',
      beginnerTip:
        'ลองพิมพ์คำสำคัญเช่น PostgreSQL, Redis, Node.js 20, PM2, Python, Certbot, Fail2ban, Timezone, SSH hardening หรือ "เปิด port 8080"',
    });
  }

  return blocks;
}
