"use client";

import { useEffect } from "react";

/**
 * Password reset links can land on the home page with the token in the address.
 * This sends them on to the reset page with the token still attached.
 */
export function RecoveryRedirect() {
  useEffect(() => {
    const { hash, pathname } = window.location;
    if (pathname === "/" && hash.includes("type=recovery")) {
      window.location.replace(`/reset-password${hash}`);
    }
  }, []);

  return null;
}
