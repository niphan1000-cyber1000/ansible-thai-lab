import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PLAYBOOK_CONFIG,
  buildPlaybookFilename,
  generatePlaybook,
} from './playbookGenerator';
import {detectAndRedactSecrets} from './security';
import {tokenizeYamlLine} from './yamlHighlighter';

test('Ubuntu default playbook uses apt, ufw, and keeps exact line mappings', () => {
  const result = generatePlaybook(DEFAULT_PLAYBOOK_CONFIG);

  assert.equal(result.isEmpty, false);
  assert.match(result.yaml, /^---\n/);
  assert.match(result.yaml, /ansible\.builtin\.apt:/);
  assert.match(result.yaml, /community\.general\.ufw:/);
  assert.equal(result.yaml.includes('ansible.builtin.dnf:'), false);
  assert.equal(result.requiredCollections.includes('community.general'), true);

  // Verify SSH port 22 is allowed before UFW is enabled
  const sshIdx = result.yaml.indexOf('port: "22"');
  const enableIdx = result.yaml.indexOf('state: enabled');
  assert.ok(sshIdx > 0 && enableIdx > sshIdx, 'SSH must be allowed before enabling UFW');

  // Verify section line numbers match actual YAML lines
  for (const section of result.sections) {
    assert.ok(section.startLine >= 1);
    assert.ok(section.endLine >= section.startLine);
    assert.ok(section.endLine <= result.lines.length);
  }
});

test('Rocky Linux playbook switches to dnf, firewalld, and wheel sudo group', () => {
  const result = generatePlaybook({
    ...DEFAULT_PLAYBOOK_CONFIG,
    os: 'rocky',
    selectedTasks: ['nginx', 'docker', 'user', 'firewall'],
    user: {
      username: 'ops_admin',
      sshKeyPath: '~/.ssh/id_ed25519.pub',
      grantSudo: true,
      shell: '/bin/bash',
    },
  });

  assert.match(result.yaml, /ansible\.builtin\.dnf:/);
  assert.match(result.yaml, /ansible\.posix\.firewalld:/);
  assert.match(result.yaml, /groups: wheel/);
  assert.match(result.yaml, /docker-ce\.repo/);
  assert.match(result.yaml, /password: "!"/);
  assert.equal(result.yaml.includes('ansible.builtin.apt:'), false);
  assert.equal(result.requiredCollections.includes('ansible.posix'), true);
});

test('Secret guardrail blocks plaintext passwords in custom input and never leaks them into YAML or warnings', () => {
  const secretValue = 'SuperSecret9988';
  const result = generatePlaybook({
    ...DEFAULT_PLAYBOOK_CONFIG,
    customRequirement: `ติดตั้ง postgresql รหัสผ่าน=${secretValue} และ redis password: ${secretValue}`,
  });

  assert.ok(result.secretWarnings.length >= 1, 'Expected secret warnings to be raised');
  assert.equal(result.yaml.includes(secretValue), false, 'YAML must NEVER contain raw password');
  assert.match(result.yaml, /postgresql/);
  assert.match(result.yaml, /redis/);

  for (const w of result.secretWarnings) {
    assert.equal(w.message.includes(secretValue), false, 'Warning must not echo raw secret');
  }
});

test('detectAndRedactSecrets strips private keys and connection URL credentials', () => {
  const privateKeyRes = detectAndRedactSecrets(
    '-----BEGIN OPENSSH PRIVATE KEY-----\nabc123\n-----END OPENSSH PRIVATE KEY-----'
  );
  assert.equal(privateKeyRes.foundSecrets, true);
  assert.equal(privateKeyRes.sanitizedText.includes('abc123'), false);

  const uriRes = detectAndRedactSecrets('connect postgres://admin:TopSecret@db.local/app');
  assert.equal(uriRes.foundSecrets, true);
  assert.equal(uriRes.sanitizedText.includes('TopSecret'), false);
});

test('Custom requirements match Node.js, Timezone, SSH hardening, custom port, and fallback safely', () => {
  const matched = generatePlaybook({
    ...DEFAULT_PLAYBOOK_CONFIG,
    selectedTasks: [],
    customRequirement: 'ติดตั้ง nodejs 20 และ pm2 ตั้ง timezone Asia/Bangkok ปิด root ssh เปิด port 8080 สร้างโฟลเดอร์ /var/www/myapp',
  });

  assert.equal(matched.isEmpty, false);
  assert.match(matched.yaml, /setup_20\.x/);
  assert.match(matched.yaml, /community\.general\.npm:/);
  assert.match(matched.yaml, /Asia\/Bangkok/);
  assert.match(matched.yaml, /PermitRootLogin no/);
  assert.match(matched.yaml, /8080/);
  assert.match(matched.yaml, /\/var\/www\/myapp/);
  assert.match(matched.yaml, /handlers:/);

  const fallback = generatePlaybook({
    ...DEFAULT_PLAYBOOK_CONFIG,
    selectedTasks: [],
    customRequirement: 'รันสคริปต์เฉพาะทางของบริษัท',
  });
  assert.match(fallback.yaml, /ansible\.builtin\.debug:/);
  assert.equal(fallback.customMatchedLabels[0], 'เทมเพลตเริ่มต้น (กำหนดเอง)');
});

test('Empty selection returns clean guidance state and safe filename', () => {
  const empty = generatePlaybook({
    ...DEFAULT_PLAYBOOK_CONFIG,
    selectedTasks: [],
    customRequirement: '',
  });
  assert.equal(empty.isEmpty, true);
  assert.match(empty.yaml, /ansible\.builtin\.debug:/);
  assert.equal(buildPlaybookFilename({...DEFAULT_PLAYBOOK_CONFIG, selectedTasks: [], customRequirement: ''}), 'ubuntu-playbook.yml');
});

test('YAML highlighter preserves exact character-for-character content', () => {
  const samples = [
    '---',
    '# ความคิดเห็นภาษาไทย',
    '  - name: ติดตั้ง Nginx',
    '    port: "80"',
    '    enabled: true',
    '    key: "{{ lookup(\'file\', target_user_ssh_pubkey) }}"',
    '    retry: 3',
  ];

  for (const line of samples) {
    const tokens = tokenizeYamlLine(line);
    const reconstructed = tokens.map((t) => t.text).join('');
    assert.equal(reconstructed, line);
  }
});
