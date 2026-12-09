import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { APP_ORIGIN, HUB_REGISTER, HUB_SIGN_IN, isLocalClerk } from "@/lib/auth-urls";
import { AuthProvider } from "@/lib/auth-context";
import { THEME_SCRIPT } from "@/lib/theme-script";
import { AccountThemeSync, ThemeSync } from "@/components/app/theme-switch";
import "./globals.css";

// Fonts come from Joshua Miller's WorldStreet design system (worldstreet/styles, imported by globals.css): Geist
// for the UI, Manrope for headings, display and money figures, Geist Mono for code. They replaced DM Sans, Archivo
// and Poppins on 8 Dec 2026; app/globals.css points the old font variables at them.

const DESCRIPTION = "Go live, get backed in battles and get tipped in crypto. Watch the rooms that are live right now on Xstream, part of WorldStreet.";

// metadataBase is the production host, so shared links and the OG image never point at staging or localhost.
// No canonical here: every page would inherit it. Each public page sets its own.
export const metadata: Metadata = {
  metadataBase: new URL(APP_ORIGIN),
  title: { default: "Xstream: crypto livestreaming on WorldStreet", template: "%s · Xstream" },
  description: DESCRIPTION,
  applicationName: "Xstream",
  openGraph: { siteName: "Xstream", type: "website", title: "Xstream: crypto livestreaming on WorldStreet", description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: "Xstream: crypto livestreaming on WorldStreet", description: DESCRIPTION },
};

/** Clerk's own sign-in card, wearing Xtream's mark and ground. */
const clerkAppearance = {
  layout: { logoImageUrl: "/images/xtream-mark-square.png", logoPlacement: "inside" as const },
  variables: {
    colorPrimary: "#EC1229",
    colorBackground: "#141417",
    colorText: "#F2F2F3",
    colorInputBackground: "#1B1B20",
    borderRadius: "10px",
  },
};

/**
 * In production sign-in happens on the worldstreetgold.com hub's own /login,
 * and anyone already signed in there is handshaken over without a form (the
 * satellite handshake lives in middleware.ts, on the server). Locally (a
 * pk_test_ key) the app runs standalone against the Clerk test instance
 * with its own /sign-in page. Two explicit branches — ClerkProvider's props
 * are a discriminated union, so a conditional spread doesn't type-check.
 */
function ClerkAuthProvider({ children }: { children: React.ReactNode }) {
  if (!isLocalClerk) {
    // NOT isSatellite here, only in middleware.ts. A satellite clerk-js that
    // finds nobody signed in sends the browser to `https://clerk.<domain>/
    // v1/client/sync`, which for domain="worldstreetgold.com" is the hub's
    // own Clerk, and it refuses the request ("link_domain must be included")
    // — so every signed-out visitor to a public page ended on a raw JSON
    // error (production, 2026-09-29). WorldSpace never shows it because it
    // has no public pages: its server sends signed-out visitors to /login
    // before clerk-js runs. On a subdomain of the hub the browser needs no
    // sync anyway: it reads the hub's session from clerk.worldstreetgold.com
    // directly, and the server-side handshake still runs in middleware.ts.
    return (
      <ClerkProvider
        appearance={clerkAppearance}
        signInUrl={HUB_SIGN_IN}
        signUpUrl={HUB_REGISTER}
        signInFallbackRedirectUrl={`${APP_ORIGIN}/explore`}
        signUpFallbackRedirectUrl={`${APP_ORIGIN}/explore`}
      >
        {children}
      </ClerkProvider>
    );
  }
  return (
    <ClerkProvider appearance={clerkAppearance} signInUrl="/sign-in" signUpUrl="/sign-up">
      {children}
    </ClerkProvider>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkAuthProvider>
      {/* The head script sets data-theme before paint, so <html> differs from the server's on purpose. */}
      {/* data-platform="xtream": the DS's Xstream brand (scarlet) and focus colours; the switcher reads it too. */}
      <html lang="en" data-platform="xtream" className="dark" suppressHydrationWarning>
        <head>
          <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        </head>
        <body
          className="antialiased bg-background text-foreground"
        >
          <ThemeSync />
          <AuthProvider>
            <AccountThemeSync />
            {children}
          </AuthProvider>
        </body>
      </html>
    </ClerkAuthProvider>
  );
}
