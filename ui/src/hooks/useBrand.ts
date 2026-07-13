"use client";

import { useEffect, useState } from "react";

import { useAppConfig } from "@/context/AppConfigContext";
import { resolveBrowserBackendUrl } from "@/lib/apiClient";

import { BrandConfig, DEFAULT_BRAND } from "../config/whitelabel";

const brandCache = new Map<string, BrandConfig>();

export function useBrand(): BrandConfig {
  const [brand, setBrand] = useState<BrandConfig>(DEFAULT_BRAND);
  const { config } = useAppConfig();

  useEffect(() => {
    // Only runs on the client
    const currentHost = window.location.host;

    if (brandCache.has(currentHost)) {
      setBrand(brandCache.get(currentHost)!);
      return;
    }

    async function fetchBrand() {
      try {
        const baseUrl = resolveBrowserBackendUrl(config?.backendApiEndpoint);
        const res = await fetch(`${baseUrl}/api/v1/public/whitelabel/${currentHost}`);
        if (res.ok) {
          const data = await res.json();
          const loadedBrand: BrandConfig = {
            ...DEFAULT_BRAND,
            name: data.application_name || DEFAULT_BRAND.name,
            logoPath: data.logo_url || DEFAULT_BRAND.logoPath,
            faviconPath: data.favicon_url || DEFAULT_BRAND.faviconPath,
            sidebarPreference: data.sidebar_preference || DEFAULT_BRAND.sidebarPreference,
            colorTheme: data.color_theme || DEFAULT_BRAND.colorTheme,
          };
          brandCache.set(currentHost, loadedBrand);
          setBrand(loadedBrand);
        } else {
          brandCache.set(currentHost, DEFAULT_BRAND);
        }
      } catch (err) {
        brandCache.set(currentHost, DEFAULT_BRAND);
      }
    }
    fetchBrand();
  }, [config?.backendApiEndpoint]);

  return brand;
}
