import fs from 'node:fs';
import {DEFAULT_PLAYBOOK_CONFIG as base, generatePlaybook} from '../src/lib/playbookGenerator';

const request =
  'ติดตั้ง git curl htop postgresql redis python certbot fail2ban nodejs pm2 ตั้ง timezone Asia/Bangkok ปิด root ssh เปิด port 8080 สร้างโฟลเดอร์ /var/www/myapp';

fs.mkdirSync('samples', {recursive: true});
for (const os of ['ubuntu', 'rocky'] as const) {
  const {yaml} = generatePlaybook({
    ...base,
    os,
    playName: 'ทดสอบ: ชื่อที่มี colon',
    selectedTasks: ['user', 'nginx', 'docker', 'firewall'],
    customRequirement: request,
  });
  fs.writeFileSync(`samples/${os}.yml`, yaml);
}
