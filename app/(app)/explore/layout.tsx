import type { Metadata } from "next";

// The page itself is a client component, so its title, description and canonical live here.
export const metadata: Metadata = {
  title: "Explore live streams",
  description: "See who is live right now on Xstream: trading calls, battles, gaming and more, free to watch.",
  alternates: { canonical: "/explore" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <h1 className="sr-only">Explore live streams</h1>
      {children}
    </>
  );
}
