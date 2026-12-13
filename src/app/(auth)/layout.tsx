import Link from "next/link";
import { Trees } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background flex flex-col justify-between p-4 sm:p-8">
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 font-semibold text-lg text-primary">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Trees className="h-5 w-5" />
          </span>
          HytteHub
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-md">{children}</div>
      </main>

      <footer className="text-center text-xs text-muted-foreground py-4">
        HytteHub — Private collaborative cabin trip planning
      </footer>
    </div>
  );
}
