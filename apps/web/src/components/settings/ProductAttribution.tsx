import { PRODUCT_ATTRIBUTION } from "@t3tools/shared/productAttribution";

import { cn } from "../../lib/utils";

export function ProductAttribution({ className }: { readonly className?: string }) {
  return <span className={cn("text-muted-foreground", className)}>{PRODUCT_ATTRIBUTION}</span>;
}
