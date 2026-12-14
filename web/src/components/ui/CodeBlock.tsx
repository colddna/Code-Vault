import { CopyButton } from "./CopyButton";

/** The entry's code, with a Copy button. */
export function CodeBlock({ code, language }: { code: string; language: string }) {
  return (
    <div className="shell">
      <strong>CodeBlock</strong> <code>components/ui/CodeBlock.tsx</code> · {language}{" "}
      <CopyButton text={code} label="Copy code" />
      <pre>{code}</pre>
    </div>
  );
}
