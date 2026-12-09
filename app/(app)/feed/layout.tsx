import type { Metadata } from "next";

// The page itself is a client component, so its title, description and canonical live here.
export const metadata: Metadata = {
  title: "Live feed",
  description: "Swipe through the streams that are live on Xstream right now, one room at a time.",
  alternates: { canonical: "/feed" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <h1 className="sr-only">Live feed</h1>
      {children}
    </>
  );
}
