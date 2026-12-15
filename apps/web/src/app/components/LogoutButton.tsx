"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Signs the user out and returns to the login page. */
export function LogoutButton() {
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Clearing the cookie is best-effort; the redirect below still applies.
    } finally {
      window.location.assign("/login");
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleSignOut}
      disabled={isSigningOut}
      aria-label="Sign out"
    >
      <LogOut
        className="mr-2 h-4 w-4"
        aria-hidden="true"
      />
      {isSigningOut ? "Signing out…" : "Sign out"}
    </Button>
  );
}
