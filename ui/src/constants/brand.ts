import { BrandConfig, DEFAULT_BRAND, getBrandConfig } from "../config/whitelabel";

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

export const BRAND = new Proxy(DEFAULT_BRAND, {
  get: function (target, prop) {
    const config = getBrandConfig(getHost());
    return config[prop as keyof typeof config];
  }
});
