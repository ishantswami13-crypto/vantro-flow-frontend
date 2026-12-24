import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/access",
  title: "Request a pilot",
  description:
    "Apply for a private Halvor pilot in three short steps: your company, where your models are kept, and what you need. See model risk for NBFCs on a made-up lender first.",
});

export default function AccessLayout({ children }: { children: React.ReactNode }) {
  return children;
}
