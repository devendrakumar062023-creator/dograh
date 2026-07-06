import { cn } from "@/lib/utils";
import { BRAND } from "@/constants/brand";

// Reusable brand wordmark. Theme-aware by default.
// Pass `inverse` to force the light logo on an always-dark surface.
// Pass `mark` to render the square logo mark instead of the full wordmark.
export function BrandLogo({
  className,
  inverse = false,
  mark = false,
}: {
  className?: string;
  inverse?: boolean;
  mark?: boolean;
}) {
  if (mark) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src="/dograh-mark.png" alt={BRAND.name} className={cn("w-auto select-none", className)} />
    );
  }
  if (inverse) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src="/dograh-logo-inverse.png" alt={BRAND.name} className={cn("w-auto select-none", className)} />
    );
  }
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/dograh-logo.png" alt={BRAND.name} className={cn("block w-auto select-none dark:hidden", className)} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/dograh-logo-inverse.png" alt={BRAND.name} className={cn("hidden w-auto select-none dark:block", className)} />
    </>
  );
}
