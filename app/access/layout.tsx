import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/access",
  title: "Request a pilot",
  description:
    "Ask for a readiness pack, a full model risk review, the yearly platform or a demo.",
});

export default function AccessLayout({ children }: { children: React.ReactNode }) {
  return children;
}
