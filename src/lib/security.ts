import type {PlaybookConfig, SecretWarning} from './types';

interface SecretPatternRule {
  id: string;
  label: string;
  regex: RegExp;
  replacement: string;
}

const SECRET_RULES: SecretPatternRule[] = [
  {
    id: 'private-key',
    label: 'SSH Private Key',
    regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/gi,
    replacement: '[REDACTED_PRIVATE_KEY]',
  },
  {
    id: 'connection-uri',
    label: 'ข้อมูลรหัสผ่านใน URL',
    regex: /\b([a-z][a-z0-9+.-]*:\/\/[^:\s/@]+):([^@\s/]+)@/gi,
    replacement: '$1:[REDACTED_PASSWORD]@',
  },
  {
    id: 'thai-password',
    label: 'รหัสผ่านภาษาไทย',
    regex: /(รหัสผ่าน|รหัส|พาสเวิร์ด)\s*(?:คือ|เป็น|=|:|->|ว่า)?\s*["']?([^\s"',;\n]{2,})["']?/gi,
    replacement: '$1 [REDACTED]',
  },
  {
    id: 'en-password-kv',
    label: 'Password / Secret',
    regex:
      /\b(password|passwd|pwd|pass|secret|client_secret|api_key|apikey|access_key|auth_token|token|db_pass|db_password|root_password)\s*(?:=|:|is)\s*["']?([^\s"',;\n]+)["']?/gi,
    replacement: '$1=[REDACTED]',
  },
  {
    id: 'ansible-become-pass',
    label: 'ansible_become_pass / ansible_ssh_pass',
    regex: /\b(ansible_password|ansible_ssh_pass|ansible_become_pass)\s*(?:=|:)\s*["']?([^\s"',;\n]+)["']?/gi,
    replacement: '$1=[REDACTED]',
  },
];

export interface SanitizeResult {
  sanitizedText: string;
  warnings: SecretWarning[];
  foundSecrets: boolean;
}

/**
 * Scans user text for hardcoded passwords, tokens, keys, or credentials and strips them
 * so raw secrets never appear in generated YAML or warning messages.
 */
export function detectAndRedactSecrets(
  text: string,
  source: SecretWarning['source'] = 'customRequirement'
): SanitizeResult {
  if (!text) {
    return {sanitizedText: '', warnings: [], foundSecrets: false};
  }

  let sanitizedText = text;
  const warnings: SecretWarning[] = [];

  for (const rule of SECRET_RULES) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(sanitizedText)) {
      rule.regex.lastIndex = 0;
      sanitizedText = sanitizedText.replace(rule.regex, rule.replacement);
      warnings.push({
        id: `${source}-${rule.id}`,
        source,
        label: rule.label,
        message: `ตรวจพบ${rule.label}ในข้อความ จึงตัดค่าจริงออกอัตโนมัติและไม่นำไปใส่ใน Playbook แนะนำให้ใช้ SSH key, vars_prompt หรือ Ansible Vault แทน`,
      });
    }
  }

  return {
    sanitizedText,
    warnings,
    foundSecrets: warnings.length > 0,
  };
}

/**
 * Validates that a generated playbook string never contains accidental plaintext password fields.
 */
export function auditConfigSecrets(config: PlaybookConfig): {
  warnings: SecretWarning[];
  sanitizedCustomRequirement: string;
} {
  const customResult = detectAndRedactSecrets(config.customRequirement, 'customRequirement');
  const userResult = detectAndRedactSecrets(config.user.sshKeyPath, 'user');
  const usernameResult = detectAndRedactSecrets(config.user.username, 'user');
  const dockerUserResult = detectAndRedactSecrets(config.docker.dockerUser, 'docker');
  const nginxResult = detectAndRedactSecrets(config.nginx.serverName, 'nginx');
  const hostsResult = detectAndRedactSecrets(config.hosts, 'hosts');

  return {
    sanitizedCustomRequirement: customResult.sanitizedText,
    warnings: [
      ...customResult.warnings,
      ...userResult.warnings,
      ...usernameResult.warnings,
      ...dockerUserResult.warnings,
      ...nginxResult.warnings,
      ...hostsResult.warnings,
    ],
  };
}

export function sanitizeLinuxUsername(raw: string, fallback = 'deploy'): string {
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!cleaned || /^[0-9]/.test(cleaned)) {
    return fallback;
  }
  return cleaned.slice(0, 32);
}

export function sanitizeHostPattern(raw: string, fallback = 'all'): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9._,:*-]/g, '');
  return cleaned || fallback;
}

export function sanitizeServerName(raw: string, fallback = '_'): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9._*-]/g, '');
  return cleaned || fallback;
}

export function sanitizeSshKeyPath(raw: string, fallback = '~/.ssh/id_ed25519.pub'): string {
  const trimmed = raw.trim();
  if (!trimmed || /PRIVATE KEY/i.test(trimmed)) {
    return fallback;
  }
  return trimmed.replace(/["'\\`\n\r]/g, '');
}

export function sanitizePort(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  const rounded = Math.round(value);
  if (rounded < 1 || rounded > 65535) return fallback;
  return rounded;
}

export function parseExtraPorts(raw: string): number[] {
  const matches = raw.match(/\d{1,5}/g) ?? [];
  const seen = new Set<number>();
  const ports: number[] = [];
  for (const m of matches) {
    const num = Number(m);
    if (num >= 1 && num <= 65535 && !seen.has(num)) {
      seen.add(num);
      ports.push(num);
    }
  }
  return ports.slice(0, 10);
}

export function yamlQuote(value: string): string {
  const singleLine = value.replace(/[\r\n]+/g, ' ').trim();
  return `"${singleLine.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}
