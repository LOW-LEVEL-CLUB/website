/** Text as the bits a computer stores for it, one group per byte. */
export function Binary({ text, className = "" }: { text: string; className?: string }) {
  const bytes = [...new TextEncoder().encode(text)].map((b) => b.toString(2).padStart(8, "0"));
  return (
    <span aria-hidden className={`flex flex-wrap gap-x-[1ch] font-mono text-field select-none ${className}`}>
      {bytes.map((b, i) => <span key={i}>{b}</span>)}
    </span>
  );
}
