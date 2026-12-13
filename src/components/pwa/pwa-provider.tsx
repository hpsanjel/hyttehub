"use client";

import * as React from "react";
import { Download, Share, PlusSquare, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaContextValue {
  isStandalone: boolean;
  isIOS: boolean;
  canPromptNatively: boolean;
  canShowInstall: boolean;
  bannerDismissed: boolean;
  dismissBanner: () => void;
  triggerInstall: () => Promise<void>;
}

const DISMISS_STORAGE_KEY = "hyttehub_pwa_banner_dismissed_v1";
const DISMISS_EVENT = "hyttehub-pwa-banner-dismissed";

const PwaContext = React.createContext<PwaContextValue>({
  isStandalone: false,
  isIOS: false,
  canPromptNatively: false,
  canShowInstall: false,
  bannerDismissed: true,
  dismissBanner: () => {},
  triggerInstall: async () => {},
});

export function usePwa() {
  return React.useContext(PwaContext);
}

const noopSubscribe = () => () => {};

function subscribeStandalone(callback: () => void) {
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", callback);
  window.addEventListener("appinstalled", callback);
  return () => {
    media.removeEventListener("change", callback);
    window.removeEventListener("appinstalled", callback);
  };
}

function getStandaloneSnapshot() {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean(nav.standalone)
  );
}

function getIosSnapshot() {
  const ua = window.navigator.userAgent;
  return (
    (/iPad|iPhone|iPod/.test(ua) &&
      !(window as Window & { MSStream?: unknown }).MSStream) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1)
  );
}

function subscribeBannerDismissed(callback: () => void) {
  window.addEventListener(DISMISS_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(DISMISS_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getBannerDismissedSnapshot() {
  try {
    return window.localStorage.getItem(DISMISS_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [installedNow, setInstalledNow] = React.useState(false);
  const [iosHelpOpen, setIosHelpOpen] = React.useState(false);

  const isStandaloneMedia = React.useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    () => false
  );
  const isIOS = React.useSyncExternalStore(
    noopSubscribe,
    getIosSnapshot,
    () => false
  );
  const bannerDismissed = React.useSyncExternalStore(
    subscribeBannerDismissed,
    getBannerDismissedSnapshot,
    () => true
  );

  const isStandalone = isStandaloneMedia || installedNow;

  React.useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {
          // Ignore registration failures in unsupported contexts
        });
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setInstalledNow(true);
      toast.success("HytteHub installed as an app");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const dismissBanner = React.useCallback(() => {
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new Event(DISMISS_EVENT));
  }, []);

  const triggerInstall = React.useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }

    if (isIOS) {
      setIosHelpOpen(true);
      return;
    }

    toast.info(
      "Use your browser menu or address bar install icon to install HytteHub."
    );
  }, [deferredPrompt, isIOS]);

  const canPromptNatively = Boolean(deferredPrompt);
  const canShowInstall = !isStandalone && (canPromptNatively || isIOS);

  const value = React.useMemo<PwaContextValue>(
    () => ({
      isStandalone,
      isIOS,
      canPromptNatively,
      canShowInstall,
      bannerDismissed,
      dismissBanner,
      triggerInstall,
    }),
    [
      isStandalone,
      isIOS,
      canPromptNatively,
      canShowInstall,
      bannerDismissed,
      dismissBanner,
      triggerInstall,
    ]
  );

  return (
    <PwaContext.Provider value={value}>
      {children}

      <Dialog open={iosHelpOpen} onOpenChange={setIosHelpOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-primary" />
              Install HytteHub on iPhone / iPad
            </DialogTitle>
            <DialogDescription>
              Add HytteHub to your Home Screen for a full-screen app experience.
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-3 text-sm text-foreground">
            <li className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-3">
              <Share className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <span>
                Tap the <strong>Share</strong> button in Safari&rsquo;s toolbar.
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-3">
              <PlusSquare className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <span>
                Scroll down and choose <strong>Add to Home Screen</strong>, then tap{" "}
                <strong>Add</strong>.
              </span>
            </li>
          </ol>
          <DialogFooter>
            <Button type="button" onClick={() => setIosHelpOpen(false)}>
              Got it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PwaContext.Provider>
  );
}

export function InstallAppButton({
  variant = "outline",
  size = "sm",
  className,
  label = "Install App",
}: {
  variant?: "default" | "outline" | "secondary" | "ghost";
  size?: "default" | "sm" | "lg" | "icon";
  className?: string;
  label?: string;
}) {
  const { canShowInstall, triggerInstall } = usePwa();

  if (!canShowInstall) {
    return null;
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={() => void triggerInstall()}
      className={className}
    >
      <Download className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </Button>
  );
}
