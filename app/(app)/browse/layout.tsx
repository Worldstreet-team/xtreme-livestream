import type { Metadata } from "next";

// The page itself is a client component, so its title, description and canonical live here.
export const metadata: Metadata = {
  title: "Browse categories",
  description: "Every category on Xstream, from crypto and markets to gaming and music, with the rooms live in each.",
  alternates: { canonical: "/browse" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
