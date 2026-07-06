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
  return "your-domain.com"; // safe fallback for SSR when env var is missing
};

export const BRAND = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || "TechFree",
  get website() { return process.env.NEXT_PUBLIC_BRAND_WEBSITE || `https://${getHost()}` },
  get privacyPolicy() { return process.env.NEXT_PUBLIC_BRAND_PRIVACY_POLICY || `https://${getHost()}/privacy-policy` },
  get termsOfService() { return process.env.NEXT_PUBLIC_BRAND_TOS || `https://${getHost()}/terms-of-service` },
  get supportEmail() { return process.env.NEXT_PUBLIC_BRAND_SUPPORT_EMAIL || `support@${getHost()}` },
  get communityUrl() { return process.env.NEXT_PUBLIC_BRAND_COMMUNITY_URL || "" },
  get docsUrl() { return process.env.NEXT_PUBLIC_DOCS_URL || `https://docs.${getHost()}` },
};
