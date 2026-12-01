import logo from "@/assets/running-trio-arabic-adventure-logo.png.asset.json";
import { BRAND_LOGO_ALT } from "@/lib/library";

export function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <img
      className={className}
      src={logo.url}
      alt={BRAND_LOGO_ALT}
      width={1536}
      height={1024}
    />
  );
}
