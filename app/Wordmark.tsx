export function Wordmark({ ar }: { ar: boolean }) {
  return ar ? (
    <span className="text-xl font-bold">النص البشري</span>
  ) : (
    <span className="font-serif text-[22px] leading-none tracking-[-0.01em]">
      The <span className="changed">Human</span> Text
    </span>
  );
}
