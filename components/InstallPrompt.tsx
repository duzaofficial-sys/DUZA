"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const HIDE_ON = ["/login", "/terms", "/admin", "/dashboard", "/checkout", "/slip"];
const KEY = "duzaInstallClosedAt";
const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;

export default function InstallPrompt() {
  const pathname = usePathname();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [inAppBrowser, setInAppBrowser] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [show, setShow] = useState(false);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) {
      setInstalled(true);
      return;
    }

    const ua = window.navigator.userAgent;
    const ios =
      /iphone|ipad|ipod/i.test(ua) ||
      (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
    setIsIOS(ios);
    setInAppBrowser(/FBAN|FBAV|Instagram|WhatsApp|Line\/|Snapchat|TikTok|; wv\)/i.test(ua));

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setShow(false);
    };
    const onOpen = () => setShow(true); // "Install the app" from the menu
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("duza-install", onOpen);

    // Show it by itself after a few seconds, unless it was closed recently
    let closedAt = 0;
    try {
      closedAt = Number(localStorage.getItem(KEY) || 0);
    } catch (e) {}
    const timer = setTimeout(() => {
      if (Date.now() - closedAt > TWO_WEEKS) setShow(true);
    }, 8000);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("duza-install", onOpen);
    };
  }, []);

  function close() {
    setShow(false);
    try {
      localStorage.setItem(KEY, String(Date.now()));
    } catch (e) {}
  }

  async function install() {
    if (deferred) {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === "accepted") setInstalled(true);
      setDeferred(null);
      setShow(false);
    } else {
      setHint(true);
    }
  }

  if (installed || !show) return null;
  if (pathname === "/" || HIDE_ON.some((p) => pathname === p || pathname.startsWith(p + "/"))) return null;

  const small = { fontSize: 12, color: "#dcfce7", margin: "4px 0 0 0", lineHeight: 1.4 } as const;

  return (
    <div
      style={{
        position: "fixed",
        bottom: "calc(96px + env(safe-area-inset-bottom))",
        left: 16,
        right: 16,
        maxWidth: 420,
        margin: "0 auto",
        zIndex: 8800,
        backgroundColor: "#0B5E1E",
        color: "#ffffff",
        padding: 14,
        borderRadius: 16,
        border: "1px solid rgba(212,175,55,0.6)",
        boxShadow: "0 10px 25px rgba(0,0,0,0.3)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <div>
        <p style={{ fontWeight: 700, fontSize: 14, margin: 0 }}>Install the DUZA app</p>
        {isIOS && inAppBrowser ? (
          <p style={small}>Open DUZA in <strong>Safari</strong> first, then tap <strong>Share</strong> and <strong>Add to Home Screen</strong>.</p>
        ) : isIOS ? (
          <p style={small}>Tap the <strong>Share</strong> button, then <strong>Add to Home Screen</strong>.</p>
        ) : hint ? (
          <p style={small}>Open your browser menu (⋮) and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
        ) : (
          <p style={small}>Add DUZA to your home screen for faster access.</p>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        {!isIOS && !hint && (
          <button
            onClick={install}
            style={{ backgroundColor: "#D4AF37", color: "#0B5E1E", border: "none", borderRadius: 999, padding: "8px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}
          >
            Install
          </button>
        )}
        <button
          onClick={close}
          aria-label="Close"
          style={{ background: "transparent", border: "none", color: "#bbf7d0", fontSize: 16, cursor: "pointer", padding: "4px 8px" }}
        >
          ✕
        </button>
      </div>
    </div>
  );
}