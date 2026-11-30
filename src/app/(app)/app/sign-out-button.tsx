"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth/client";

export function SignOutButton() {
  const router = useRouter();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Sair"
      onClick={async () => {
        await signOut();
        router.replace("/sign-in");
        router.refresh();
      }}
    >
      <LogOut />
    </Button>
  );
}
