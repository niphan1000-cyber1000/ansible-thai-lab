import {useEffect, useRef} from 'react';
import {tokenizeYamlLine, type YamlTokenType} from '../lib/yamlHighlighter';

interface YamlCodeViewProps {
  lines: string[];
  highlightRange: {start: number; end: number} | null;
}

const TOKEN_CLASSES: Record<YamlTokenType, string> = {
  comment: 'text-[#7F8EA4] italic',
  'doc-marker': 'text-[#F09A89] font-semibold',
  dash: 'text-[#F09A89]',
  key: 'text-[#7CC4FA]',
  colon: 'text-[#B5C1D2]',
  string: 'text-[#95DF9E]',
  variable: 'text-[#F5CC84]',
  boolean: 'text-[#F4A5B8]',
  number: 'text-[#F5CC84]',
  plain: 'text-[#DFE6F0]',
};

export function YamlCodeView({lines, highlightRange}: YamlCodeViewProps) {
  const highlightedLineRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (highlightRange && highlightedLineRef.current) {
      highlightedLineRef.current.scrollIntoView({behavior: 'smooth', block: 'nearest'});
    }
  }, [highlightRange]);

  return (
    <div
      data-testid="yaml-code-view"
      className="max-h-[420px] overflow-auto bg-[#0A0E14] font-mono text-[13px] leading-[1.65]"
    >
      <div className="min-w-max py-4">
        {lines.map((line, index) => {
          const lineNumber = index + 1;
          const isHighlighted =
            highlightRange !== null &&
            lineNumber >= highlightRange.start &&
            lineNumber <= highlightRange.end;
          const isHighlightStart = highlightRange !== null && lineNumber === highlightRange.start;
          const tokens = tokenizeYamlLine(line);

          return (
            <div
              key={`${lineNumber}-${line}`}
              ref={isHighlightStart ? highlightedLineRef : null}
              className={`flex px-4 transition-colors ${
                isHighlighted ? 'bg-[#1F2B40]' : 'hover:bg-[#131A26]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`mr-4 w-8 shrink-0 select-none text-right tabular-nums ${
                  isHighlighted ? 'text-[#F09A89]' : 'text-[#556379]'
                }`}
              >
                {lineNumber}
              </span>
              <span className="whitespace-pre text-[#DFE6F0]">
                {tokens.length === 0 ? ' ' : null}
                {tokens.map((token, tokenIdx) => (
                  <span key={tokenIdx} className={TOKEN_CLASSES[token.type]}>
                    {token.text}
                  </span>
                ))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
