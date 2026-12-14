import type { ReactNode } from "react";
import styles from "./ui.module.css";

type Props = {
  kind: "loading" | "error" | "empty";
  children: ReactNode;
  onRetry?: () => void;
  action?: ReactNode;
};

/** Loading, error (with Retry) and empty messages, all in one consistent box. */
export function StatusBox({ kind, children, onRetry, action }: Props) {
  return (
    <div className={styles.status} data-kind={kind} role={kind === "error" ? "alert" : "status"}>
      <p>{children}</p>
      {onRetry && (
        <button type="button" className="btn btn-small" onClick={onRetry}>
          Retry
        </button>
      )}
      {action}
    </div>
  );
}
