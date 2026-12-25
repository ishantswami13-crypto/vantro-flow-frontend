"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { ChatStart } from "@/components/scan/ChatStart";
import { useShortMenu } from "@/lib/modelInventory";

// Home is a chat start, as in Harvey: a greeting and one box first, then the
// workspace under it (ready questions, what is waiting, Vault folders and
// agents), loaded after the box is usable so it still opens instantly.
// With the short menu, home is the model inventory.
export default function HomePage() {
  const router = useRouter(), { short } = useShortMenu();
  useEffect(() => { if (short) router.replace("/models"); }, [short, router]);
  return (
    <DashboardLayout pageTitle="Home">
      {!short && <ChatStart workspace />}
    </DashboardLayout>
  );
}
