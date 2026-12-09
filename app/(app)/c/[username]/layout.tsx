import type { Metadata } from "next";

// The page is a client component; the handle in the URL is enough for a title and canonical without a fetch.
export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  let handle = username;
  try {
    handle = decodeURIComponent(username);
  } catch {} // a malformed % sequence: keep the raw handle, the page shows its own "no channel" state
  return {
    title: `@${handle}`,
    description: `Watch @${handle} live on Xstream, follow the channel and catch the replays.`,
    alternates: { canonical: `/c/${encodeURIComponent(handle)}` },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
