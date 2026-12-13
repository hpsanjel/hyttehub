import Link from "next/link";
import {
  Trees,
  UtensilsCrossed,
  Vote,
  Receipt,
  CheckSquare,
  ShieldCheck,
  ShoppingCart,
  ArrowRight,
} from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { InstallAppButton } from "@/components/pwa/pwa-provider";

export default async function HomePage() {
  const user = await getSessionUser();

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card/80 backdrop-blur-xs sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 font-semibold text-lg text-primary">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Trees className="h-5 w-5" />
            </span>
            HytteHub
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <InstallAppButton variant="ghost" size="sm" label="Install" />
            {user ? (
              <Button asChild>
                <Link href="/dashboard">
                  Open Workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild>
                  <Link href="/register">Get started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3.5 py-1 text-xs font-medium text-secondary-foreground mb-6">
              Built for Norwegian hytte trips &amp; group getaways
            </span>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-foreground leading-tight">
              One calm workspace for every cabin trip together.
            </h1>
            <p className="mt-5 text-lg text-muted-foreground leading-relaxed">
              Replace scattered group chats and spreadsheets. Collect ideas, vote on dates
              and activities, plan meals by day, share live shopping lists, split receipts in
              NOK without rounding errors, and settle up cleanly after the trip.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {user ? (
                <Button asChild size="lg">
                  <Link href="/dashboard">
                    Go to Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              ) : (
                <>
                  <Button asChild size="lg">
                    <Link href="/register">
                      Start planning a trip
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <Link href="/login">Sign in</Link>
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Vote,
                title: "Ideas, Polls & Discussions",
                desc: "Propose hikes or dinners, run anonymous or ranked polls, and keep topic threads organized.",
              },
              {
                icon: UtensilsCrossed,
                title: "Day-by-Day Meal Planner",
                desc: "Plan breakfasts, lunches, and dinners, scale ingredients by servings, and highlight allergy notes.",
              },
              {
                icon: ShoppingCart,
                title: "Mobile Shopping Mode",
                desc: "Send meal ingredients to your shared supermarket list and check items off aisle by aisle.",
              },
              {
                icon: Receipt,
                title: "Exact NOK Expense Splitting",
                desc: "Upload receipts via Cloudinary, split equally or by percentage in øre, and settle debts with one click.",
              },
              {
                icon: CheckSquare,
                title: "Tasks & Packing Checklists",
                desc: "Assign cabin chores on a Kanban board and track shared packing essentials before departure.",
              },
              {
                icon: ShieldCheck,
                title: "Private & Audited Workspaces",
                desc: "Invite-only access with Owner, Admin, Member, and Viewer roles plus a full append-only audit trail.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-border bg-card p-6 shadow-xs"
                >
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="text-base font-semibold text-foreground">{item.title}</h2>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card/50 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>HytteHub — Collaborative Hytte Trip Planning</span>
          <span>Default timezone: Europe/Oslo · Currency: NOK</span>
        </div>
      </footer>
    </div>
  );
}
