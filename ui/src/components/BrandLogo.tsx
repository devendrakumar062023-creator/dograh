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
  return (
    <img src="/techfree-logo.png" alt={BRAND.name} className={cn("w-auto select-none", className)} />
  );
}
