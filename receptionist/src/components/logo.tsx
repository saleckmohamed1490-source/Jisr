import Link from "next/link";
import { Headset } from "lucide-react";
import { APP_NAME } from "@/lib/brand";

export function Logo({ href = "/dashboard", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/30">
        <Headset className="size-[18px]" />
      </span>
      <span className={`text-[15px] font-semibold tracking-tight ${light ? "text-white" : "text-zinc-900"}`}>
        {APP_NAME}
      </span>
    </Link>
  );
}
