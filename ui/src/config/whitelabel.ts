export interface BrandConfig {
  name: string;
  logoPath: string;
  faviconPath?: string;
  sidebarPreference?: string;
  colorTheme?: string;
  website: string;
  privacyPolicy: string;
  termsOfService: string;
  supportEmail: string;
  communityUrl: string;
  docsUrl: string;
}

export const DEFAULT_BRAND: BrandConfig = {
  name: "TechFree",
  logoPath: "/techfree-logo.png",
  faviconPath: "/favicon.ico",
  sidebarPreference: "both",
  colorTheme: "default",
  website: "https://techfree.com",
  privacyPolicy: "https://techfree.com/privacy-policy",
  termsOfService: "https://techfree.com/terms-of-service",
  supportEmail: "support@techfree.com",
  communityUrl: "",
  docsUrl: "https://docs.techfree.com",
};

export const WHITELABEL_DOMAINS: Record<string, BrandConfig> = {
  "cloudospire.in": {
    name: "CloudOspire",
    logoPath: "/cloudospire-logo.png",
    website: "https://cloudospire.in",
    privacyPolicy: "https://cloudospire.in/privacy",
    termsOfService: "https://cloudospire.in/terms",
    supportEmail: "support@cloudospire.in",
    communityUrl: "",
    docsUrl: "https://docs.cloudospire.in",
  },
  "chatmat.in": {
    name: "ChatMat",
    logoPath: "/chatmat-logo.png",
    website: "https://chatmat.in",
    privacyPolicy: "https://chatmat.in/privacy",
    termsOfService: "https://chatmat.in/terms",
    supportEmail: "support@chatmat.in",
    communityUrl: "",
    docsUrl: "https://docs.chatmat.in",
  },
  "clickube.com": {
    name: "Clickube",
    logoPath: "/clickube-logo.png",
    website: "https://clickube.com",
    privacyPolicy: "https://clickube.com/privacy",
    termsOfService: "https://clickube.com/terms",
    supportEmail: "support@clickube.com",
    communityUrl: "",
    docsUrl: "https://docs.clickube.com",
  },
  "apiautomation.in": {
    name: "API Automation",
    logoPath: "/apiautomation-logo.png",
    website: "https://apiautomation.in",
    privacyPolicy: "https://apiautomation.in/privacy",
    termsOfService: "https://apiautomation.in/terms",
    supportEmail: "support@apiautomation.in",
    communityUrl: "",
    docsUrl: "https://docs.apiautomation.in",
  },
};

export function getBrandConfig(host?: string | null): BrandConfig {
  if (!host) {
    return DEFAULT_BRAND;
  }

  // Normalize host (remove port if present)
  const hostname = host.split(':')[0];

  return WHITELABEL_DOMAINS[hostname] || DEFAULT_BRAND;
}
