import { CopyButton } from "./CopyButton";

/** The entry's code, with its language and a Copy button. */
export function CodeBlock({ code, language }: { code: string; language: string }) {
  return (
    <div className="shell">
      <p>
        {language} <CopyButton text={code} label="Copy code" />
      </p>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}
