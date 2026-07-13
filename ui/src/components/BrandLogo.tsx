import { useBrand } from "@/hooks/useBrand";
import { cn } from "@/lib/utils";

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
  const brand = useBrand();

  return (
    <img src={brand.logoPath} alt={brand.name} className={cn("w-auto select-none", className)} />
  );
}
