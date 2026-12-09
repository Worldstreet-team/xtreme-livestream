import type { Metadata } from "next";

// The page is a client component; the stream's own title needs the API, so this is the generic one.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return {
    title: "Live stream",
    description: "A live room on Xstream: watch, chat, send gifts and back your side in battles.",
    alternates: { canonical: `/stream/${encodeURIComponent(id)}` },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
