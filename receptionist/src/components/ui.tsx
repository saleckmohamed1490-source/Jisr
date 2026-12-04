import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Globe, MessageCircle, Phone } from "lucide-react";

/* ------------------------------------------------------------------ inputs */

export const inputClass =
  "h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 shadow-xs outline-none transition-all duration-300 ease-[var(--ease-soft)] placeholder:text-zinc-400 placeholder:transition-opacity hover:border-zinc-300 hover:shadow-sm focus:border-indigo-500 focus:shadow-md focus:shadow-indigo-500/10 focus:ring-4 focus:ring-indigo-500/10 focus:placeholder:opacity-60";

export const textareaClass = inputClass.replace("h-10", "min-h-24 py-2");

export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[13px] font-medium text-zinc-700">{label}</span>
      {children}
      {hint ? <span className="mt-1.5 block text-xs text-zinc-500">{hint}</span> : null}
    </label>
  );
}

/* ----------------------------------------------------------------- buttons */

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

export function buttonClass(variant: ButtonVariant = "primary", extra = "") {
  const base =
    "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-all duration-300 ease-[var(--ease-soft)] hover:scale-[1.03] hover:shadow-md active:scale-[0.98] outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20 disabled:pointer-events-none disabled:opacity-60";
  const styles: Record<ButtonVariant, string> = {
    primary: "bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-500 hover:shadow-indigo-600/30",
    secondary: "border border-zinc-200 bg-white text-zinc-800 shadow-xs hover:bg-zinc-50 hover:border-zinc-300",
    danger: "border border-rose-200 bg-white text-rose-600 shadow-xs hover:bg-rose-50",
    ghost: "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
  };
  return `${base} ${styles[variant]} ${extra}`;
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  className?: string;
}) {
  return (
    <Link href={href} className={buttonClass(variant, className)}>
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------- cards */

export function Card({
  children,
  className = "",
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-all duration-300 ${
        padded ? "p-5 sm:p-6" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  icon: Icon,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {Icon ? (
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
            <Icon className="size-[18px]" />
          </span>
        ) : null}
        <div>
          <h2 className="text-[15px] font-semibold text-zinc-900">{title}</h2>
          {description ? <p className="mt-0.5 text-sm text-zinc-500">{description}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
  back,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-6 sm:mb-8">
      {back ? (
        <Link href={back.href} className="mb-3 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
          ← {back.label}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-[28px]">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-zinc-500">{subtitle}</p> : null}
        </div>
        {action}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ badges */

const tones = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  yellow: "bg-amber-50 text-amber-700 ring-amber-600/20",
  red: "bg-rose-50 text-rose-700 ring-rose-600/15",
  gray: "bg-zinc-100 text-zinc-600 ring-zinc-500/15",
  blue: "bg-indigo-50 text-indigo-700 ring-indigo-600/15",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/15",
} as const;
const dots = {
  green: "bg-emerald-500",
  yellow: "bg-amber-500",
  red: "bg-rose-500",
  gray: "bg-zinc-400",
  blue: "bg-indigo-500",
  violet: "bg-violet-500",
} as const;
export type Tone = keyof typeof tones;

export function Badge({ children, tone = "gray", dot = false }: { children: ReactNode; tone?: Tone; dot?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${tones[tone]}`}
    >
      {dot ? <span className={`size-1.5 rounded-full ${dots[tone]}`} /> : null}
      {children}
    </span>
  );
}

export function statusTone(status: string): Tone {
  if (status === "new") return "blue";
  if (status === "confirmed") return "green";
  if (status === "completed") return "gray";
  if (status === "cancelled") return "red";
  return "gray";
}

/* ------------------------------------------------------------- stat cards */

const statTones = {
  indigo: "bg-indigo-50 text-indigo-600 ring-indigo-100",
  emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  violet: "bg-violet-50 text-violet-600 ring-violet-100",
} as const;

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "indigo",
  href,
  hint,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: keyof typeof statTones;
  href?: string;
  hint?: string;
}) {
  const body = (
    <Card className={`lift h-full ${href ? "hover:border-zinc-300" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-zinc-500">{label}</p>
        <span className={`flex size-9 items-center justify-center rounded-xl ring-1 ${statTones[tone]}`}>
          <Icon className="size-[18px]" />
        </span>
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900">{value}</p>
      {hint ? <p className="mt-1 text-xs text-zinc-500">{hint}</p> : null}
    </Card>
  );
  return href ? (
    <Link href={href} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}

/* ------------------------------------------------------------ empty state */

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon?: LucideIcon;
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-zinc-300 bg-white/60 px-6 py-12 text-center">
      {Icon ? (
        <span className="mb-3 flex size-11 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500">
          <Icon className="size-5" />
        </span>
      ) : null}
      {title ? <p className="text-sm font-medium text-zinc-900">{title}</p> : null}
      {children ? <p className="mt-1 max-w-sm text-sm text-zinc-500">{children}</p> : null}
    </div>
  );
}

/* ----------------------------------------------------------------- avatar */

const avatarColors = [
  "bg-indigo-100 text-indigo-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-700",
  "bg-sky-100 text-sky-700",
  "bg-violet-100 text-violet-700",
];

export function Avatar({ name, size = "md" }: { name: string | null; size?: "sm" | "md" }) {
  const label = (name ?? "?").trim() || "?";
  const initials = label
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  const color = avatarColors[[...label].reduce((s, c) => s + c.charCodeAt(0), 0) % avatarColors.length];
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${color} ${
        size === "sm" ? "size-8 text-xs" : "size-10 text-sm"
      }`}
    >
      {initials}
    </span>
  );
}

/* ---------------------------------------------------------- channel icons */

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  );
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M14 8h3V4h-3c-2.8 0-5 2.2-5 5v2H7v4h2v7h4v-7h3l1-4h-4V9c0-.6.4-1 1-1z" />
    </svg>
  );
}

const channelStyles: Record<string, { label: string; className: string; Icon: (p: { className?: string }) => ReactNode }> = {
  phone: { label: "Phone", className: "bg-indigo-50 text-indigo-600", Icon: Phone },
  web_chat: { label: "Website chat", className: "bg-sky-50 text-sky-600", Icon: MessageCircle },
  instagram: { label: "Instagram", className: "bg-pink-50 text-pink-600", Icon: InstagramIcon },
  facebook: { label: "Facebook", className: "bg-blue-50 text-blue-600", Icon: FacebookIcon },
};

export function ChannelChip({ channel }: { channel: string }) {
  const c = channelStyles[channel] ?? { label: channel, className: "bg-zinc-100 text-zinc-600", Icon: Globe };
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium ${c.className}`}>
      <c.Icon className="size-3.5" />
      {c.label}
    </span>
  );
}
