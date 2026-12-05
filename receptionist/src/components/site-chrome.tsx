import Link from "next/link";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";
import { APP_NAME } from "@/lib/brand";

/** Public pages: who runs the business (set in Vercel, never hard-coded). */
export function businessInfo() {
  return {
    legalName: process.env.LEGAL_NAME?.trim() || APP_NAME,
    contactEmail: process.env.CONTACT_EMAIL?.trim() || null,
  };
}

export function SiteHeader({ dark = false }: { dark?: boolean }) {
  return (
    <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
      <Logo light={dark} href="/" />
      <nav className="flex items-center gap-2">
        <Link href="/#pricing" className={`hidden px-3 text-sm sm:block ${dark ? "text-zinc-300 hover:text-white" : "text-zinc-600 hover:text-zinc-900"}`}>
          Pricing
        </Link>
        <ButtonLink
          href="/login"
          variant="secondary"
          className={dark ? "border-white/15 bg-white/5 text-white hover:bg-white/10" : ""}
        >
          Log in
        </ButtonLink>
        <ButtonLink href="/signup" className="hidden sm:inline-flex">
          Start free
        </ButtonLink>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  const { legalName, contactEmail } = businessInfo();
  return (
    <footer className="border-t border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-8 text-sm text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
        <p>
          © {new Date().getFullYear()} {legalName}
          {contactEmail ? (
            <>
              {" · "}
              <a href={`mailto:${contactEmail}`} className="hover:text-zinc-900">
                {contactEmail}
              </a>
            </>
          ) : null}
        </p>
        <nav className="flex gap-5">
          <Link href="/#pricing" className="hover:text-zinc-900">Pricing</Link>
          <Link href="/terms" className="hover:text-zinc-900">Terms</Link>
          <Link href="/privacy" className="hover:text-zinc-900">Privacy</Link>
          <Link href="/refund" className="hover:text-zinc-900">Refunds</Link>
        </nav>
      </div>
    </footer>
  );
}

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 pb-20 pt-6">
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">{title}</h1>
        <p className="mt-2 text-sm text-zinc-500">Last updated: {updated}</p>
        <div className="mt-8 space-y-4 text-[15px] leading-relaxed text-zinc-700 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-zinc-900 [&_li]:ml-5 [&_li]:list-disc">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
