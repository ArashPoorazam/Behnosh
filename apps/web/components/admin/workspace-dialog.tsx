import {
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { X } from "lucide-react";

export type RunOperation = (
  operation: () => Promise<void>,
  reportError?: (message: string) => void,
) => Promise<void>;

export function WorkspaceDialog({
  title,
  submitLabel,
  children,
  close,
  save,
  run,
  invalid = false,
}: {
  title: string;
  submitLabel: string;
  children: ReactNode;
  close: () => void;
  save: () => Promise<void>;
  run: RunOperation;
  invalid?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  useLayoutEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    modal.querySelector("input")?.focus();
    return () => modal.close();
  }, []);
  async function submit() {
    if (invalid || pending) return;
    setError("");
    setPending(true);
    await run(async () => {
      await save();
      close();
    }, setError);
    setPending(false);
  }
  return (
    <dialog
      className="workspace-dialog"
      ref={ref}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) close();
      }}
    >
      <form
        className="admin-form"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <header>
          <h2 id={id}>{title}</h2>
          <button
            className="icon-button"
            type="button"
            aria-label="بستن"
            disabled={pending}
            onClick={close}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        {children}
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button className="button dark" disabled={invalid || pending}>
            {pending ? "در حال ثبت…" : submitLabel}
          </button>
          <button
            type="button"
            className="text-button"
            disabled={pending}
            onClick={close}
          >
            انصراف
          </button>
        </div>
      </form>
    </dialog>
  );
}
