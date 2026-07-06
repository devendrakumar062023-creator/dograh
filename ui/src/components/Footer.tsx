import { BRAND } from "@/constants/brand";

export default function Footer() {
  return (
    <footer className="fixed bottom-0 left-0 right-0 bg-background border-t border-border py-4 px-6">
      <div className="flex justify-center items-center gap-6 text-sm text-muted-foreground">
        {BRAND.privacyPolicy && (
          <a
            href={BRAND.privacyPolicy}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground transition-colors"
          >
            Privacy Policy
          </a>
        )}
        {BRAND.privacyPolicy && BRAND.termsOfService && (
          <span className="text-border">|</span>
        )}
        {BRAND.termsOfService && (
          <a
            href={BRAND.termsOfService}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground transition-colors"
          >
            Terms of Service
          </a>
        )}
      </div>
    </footer>
  );
}
