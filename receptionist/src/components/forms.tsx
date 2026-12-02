"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type ReactNode } from "react";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import type { ActionResult } from "@/lib/types";
import { buttonClass, type ButtonVariant } from "@/components/ui";

type FormAction = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

const PendingContext = createContext(false);

/**
 * A <form> wired to a Server Action. Shows the action's message
 * ("Saved!" in green, errors in red) under the form.
 *
 * We submit manually (instead of <form action>) so React does NOT clear
 * the fields after submit — otherwise a validation error would wipe what
 * the user typed. Fields are cleared only when resetOnSuccess is set.
 */
export function ActionForm({
  action,
  children,
  className = "",
  resetOnSuccess = false,
  confirmMessage,
}: {
  action: FormAction;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  confirmMessage?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        if (confirmMessage && !window.confirm(confirmMessage)) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      <PendingContext value={pending}>{children}</PendingContext>
      {state?.message ? (
        <p
          role="status"
          className={`mt-3 flex items-start gap-1.5 text-sm ${state.ok ? "text-emerald-700" : "text-rose-600"}`}
        >
          {state.ok ? <CircleCheck className="mt-0.5 size-4 shrink-0" /> : <CircleAlert className="mt-0.5 size-4 shrink-0" />}
          <span className="break-words">{state.message}</span>
        </p>
      ) : null}
    </form>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  className = "",
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  className?: string;
}) {
  const pending = useContext(PendingContext);
  return (
    <button type="submit" disabled={pending} className={buttonClass(variant, className)}>
      {pending ? <LoaderCircle className="size-4 animate-spin" /> : null}
      {pending ? "Saving…" : children}
    </button>
  );
}
