export type YamlTokenType =
  | 'comment'
  | 'doc-marker'
  | 'dash'
  | 'key'
  | 'string'
  | 'variable'
  | 'boolean'
  | 'number'
  | 'colon'
  | 'plain';

export interface YamlToken {
  type: YamlTokenType;
  text: string;
}

/**
 * Pure YAML line tokenizer that guarantees joining all token texts
 * reproduces the exact input line character-for-character.
 */
export function tokenizeYamlLine(line: string): YamlToken[] {
  if (!line) return [];

  const trimmed = line.trim();
  if (trimmed === '---' || trimmed === '...') {
    return [{type: 'doc-marker', text: line}];
  }

  if (trimmed.startsWith('#')) {
    return [{type: 'comment', text: line}];
  }

  const tokens: YamlToken[] = [];
  let cursor = 0;

  // Leading whitespace
  const indentMatch = line.match(/^\s+/);
  if (indentMatch) {
    tokens.push({type: 'plain', text: indentMatch[0]});
    cursor = indentMatch[0].length;
  }

  // List dash "- "
  if (line.slice(cursor).startsWith('- ')) {
    tokens.push({type: 'dash', text: '-'});
    tokens.push({type: 'plain', text: ' '});
    cursor += 2;
  }

  const rest = line.slice(cursor);
  // Key: value match
  const keyMatch = rest.match(/^([a-zA-Z0-9_.-]+)(:)(\s.*)?$/);
  if (keyMatch) {
    tokens.push({type: 'key', text: keyMatch[1]});
    tokens.push({type: 'colon', text: keyMatch[2]});
    const valuePart = keyMatch[3] ?? '';
    if (valuePart) {
      tokens.push(...tokenizeValue(valuePart));
    }
    return tokens;
  }

  tokens.push(...tokenizeValue(rest));
  return tokens;
}

function tokenizeValue(segment: string): YamlToken[] {
  const trimmed = segment.trim();
  if (!trimmed) {
    return [{type: 'plain', text: segment}];
  }

  const leadingSpace = segment.slice(0, segment.indexOf(trimmed));
  const trailingSpace = segment.slice(segment.indexOf(trimmed) + trimmed.length);
  const out: YamlToken[] = [];

  if (leadingSpace) out.push({type: 'plain', text: leadingSpace});

  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    if (trimmed.includes('{{')) {
      out.push({type: 'variable', text: trimmed});
    } else {
      out.push({type: 'string', text: trimmed});
    }
  } else if (/^(true|false|yes|no|null)$/i.test(trimmed)) {
    out.push({type: 'boolean', text: trimmed});
  } else if (/^\d+(\.\d+)?$/.test(trimmed)) {
    out.push({type: 'number', text: trimmed});
  } else if (trimmed.includes('{{') && trimmed.includes('}}')) {
    out.push({type: 'variable', text: trimmed});
  } else {
    out.push({type: 'plain', text: trimmed});
  }

  if (trailingSpace) out.push({type: 'plain', text: trailingSpace});
  return out;
}
