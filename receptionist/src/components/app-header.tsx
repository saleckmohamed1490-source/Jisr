import Link from "next/link";
import { logout } from "@/app/login/actions";
import { APP_NAME } from "@/lib/brand";

export function AppHeader({ email, isAdmin }: { email: string; isAdmin: boolean }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="font-semibold text-slate-900">
            {APP_NAME}
          </Link>
          {isAdmin ? (
            <Link href="/admin" className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-medium text-white">
              Admin
            </Link>
          ) : null}
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-slate-500 sm:inline">{email}</span>
          <form action={logout}>
            <button className="rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900">
              Log out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
