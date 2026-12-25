export type TargetOS = 'ubuntu' | 'rocky';

export type PresetTaskId = 'nginx' | 'docker' | 'user' | 'firewall';

export interface NginxOptions {
  port: number;
  serverName: string;
  createSamplePage: boolean;
}

export interface DockerOptions {
  addUserToGroup: boolean;
  dockerUser: string;
  installComposePlugin: boolean;
}

export interface UserOptions {
  username: string;
  sshKeyPath: string;
  grantSudo: boolean;
  shell: '/bin/bash' | '/bin/sh';
}

export interface FirewallOptions {
  sshPort: number;
  allowHttp: boolean;
  allowHttps: boolean;
  extraPorts: string;
}

export interface PlaybookConfig {
  os: TargetOS;
  hosts: string;
  playName: string;
  become: boolean;
  selectedTasks: PresetTaskId[];
  nginx: NginxOptions;
  docker: DockerOptions;
  user: UserOptions;
  firewall: FirewallOptions;
  customRequirement: string;
}

export interface ExplanationSection {
  id: string;
  order: number;
  category: 'header' | 'vars' | 'task' | 'handler' | 'custom';
  title: string;
  moduleName: string;
  startLine: number;
  endLine: number;
  summary: string;
  whyItMatters: string;
  beginnerTip: string;
}

export interface SecretWarning {
  id: string;
  source: 'customRequirement' | 'user' | 'nginx' | 'docker' | 'hosts';
  label: string;
  message: string;
}

export interface SafetyNotice {
  id: string;
  title: string;
  detail: string;
}

export interface GeneratedPlaybook {
  yaml: string;
  lines: string[];
  filename: string;
  sections: ExplanationSection[];
  secretWarnings: SecretWarning[];
  safetyNotices: SafetyNotice[];
  requiredCollections: string[];
  inventoryTemplate: string;
  runCommands: {
    syntaxCheck: string;
    dryRun: string;
    apply: string;
    installCollections: string | null;
  };
  customMatchedLabels: string[];
  isEmpty: boolean;
}

export interface CustomTaskBlock {
  id: string;
  label: string;
  title: string;
  moduleName: string;
  lines: string[];
  summary: string;
  whyItMatters: string;
  beginnerTip: string;
  collections?: string[];
  safetyNotice?: SafetyNotice;
  handlerName?: string;
  handlerLines?: string[];
}
