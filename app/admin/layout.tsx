import type { Metadata } from "next";

// Keep the admin page out of search engines. Access itself is checked on the server.
export const metadata: Metadata = {
  title: "Admin · The Human Text",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
