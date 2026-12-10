"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

export function BackLink({ href }: { href: string | null }) {
  const router = useRouter();
  const className = "btn btn-ghost min-h-11 w-fit px-3";
  if (href) {
    return (
      <Link href={href} className={className}>
        ← Volver
      </Link>
    );
  }
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        const ref = document.referrer;
        if (ref) {
          try {
            if (new URL(ref).origin === location.origin) {
              router.back();
              return;
            }
          } catch {
            // A broken referrer falls through to the home of the app.
          }
        }
        router.push("/app");
      }}
    >
      ← Volver
    </button>
  );
}
