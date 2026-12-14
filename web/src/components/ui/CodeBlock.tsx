import { CopyButton } from "./CopyButton";
import styles from "./ui.module.css";

/** The entry's code on a dark block, with its language and a Copy button. */
export function CodeBlock({ code, language }: { code: string; language: string }) {
  return (
    <div className={styles.codeBlock}>
      <div className={styles.codeBar}>
        <span>{language}</span>
        <CopyButton text={code} label="Copy code" />
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}
