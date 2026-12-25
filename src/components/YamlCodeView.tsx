import {useEffect, useRef} from 'react';
import {tokenizeYamlLine, type YamlTokenType} from '../lib/yamlHighlighter';

interface YamlCodeViewProps {
  lines: string[];
  highlightRange: {start: number; end: number} | null;
}

const TOKEN_CLASSES: Record<YamlTokenType, string> = {
  comment: 'text-[#8B98AB] italic',
  'doc-marker': 'text-[#F29D8C] font-semibold',
  dash: 'text-[#F29D8C]',
  key: 'text-[#7CC4FA]',
  colon: 'text-[#CBD5E1]',
  string: 'text-[#9EE493]',
  variable: 'text-[#FBD38D]',
  boolean: 'text-[#F7A8B8]',
  number: 'text-[#FBD38D]',
  plain: 'text-[#E5EAF2]',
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
      className="max-h-[420px] overflow-auto bg-[#121721] font-mono text-[13px] leading-[1.65]"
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
                isHighlighted ? 'bg-[#263147]' : 'hover:bg-[#19202E]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`mr-4 w-8 shrink-0 select-none text-right tabular-nums ${
                  isHighlighted ? 'text-[#F29D8C]' : 'text-[#5C6B82]'
                }`}
              >
                {lineNumber}
              </span>
              <span className="whitespace-pre text-[#E5EAF2]">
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
