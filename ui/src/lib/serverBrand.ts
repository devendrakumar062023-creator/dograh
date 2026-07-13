import { headers } from "next/headers";
import { getServerBackendUrl } from "@/lib/apiClient";
import { BrandConfig, DEFAULT_BRAND, getBrandConfig } from "@/config/whitelabel";

const getHost = () => {
  if (typeof window !== "undefined") {
    return window.location.host;
  }
  if (process.env.NEXT_PUBLIC_APP_URL) {
    try {
      return new URL(process.env.NEXT_PUBLIC_APP_URL).host;
    } catch (e) {
      return process.env.NEXT_PUBLIC_APP_URL;
    }
  }
  return null;
};

// Helper for Server Components in App Router
export async function getServerBrand(): Promise<BrandConfig> {
  let host = null;
  try {
    const headersList = await headers();
    host = headersList.get("host");
  } catch (e) {
    // Next.js headers() throws outside of request context (e.g. static generation)
  }

  const finalHost = host || getHost();
  if (!finalHost) return DEFAULT_BRAND;

  try {
    const baseUrl = getServerBackendUrl();
    const res = await fetch(`${baseUrl}/api/v1/public/whitelabel/${finalHost}`, { next: { revalidate: 60 } });
    if (res.ok) {
      const data = await res.json();
      return {
        ...DEFAULT_BRAND,
        name: data.application_name || DEFAULT_BRAND.name,
        logoPath: data.logo_url || DEFAULT_BRAND.logoPath,
        faviconPath: data.favicon_url || DEFAULT_BRAND.faviconPath,
        sidebarPreference: data.sidebar_preference || DEFAULT_BRAND.sidebarPreference,
        colorTheme: data.color_theme || DEFAULT_BRAND.colorTheme,
      };
    }
  } catch (e) {
    // Fallback to static mapping on failure
  }
  return getBrandConfig(finalHost);
}
