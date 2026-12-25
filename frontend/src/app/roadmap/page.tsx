import type { Metadata } from "next";

import { BackButton } from "@/components/BackButton";
import { Reveal, SectionHeading } from "@/components/ui";

export const metadata: Metadata = {
  title: "Roadmap",
  description:
    "From a working demo to city-scale action: what's live, what's next.",
};

type Status = "live" | "next" | "later";

const STAGES: { title: string; status: Status; items: string[] }[] = [
  {
    title: "Live today",
    status: "live",
    items: [
      "Photo report with one-tap “Fill with AI” (the OpenAI API drafts it, you review it)",
      "Live city map of reports, with clustering, a heatmap, and ward outlines",
      "Location by GPS or map pin, with automatic ward matching",
      "Tracking codes (BLR-XXXXXX) from report to resolution",
      "Points, tiers, and city, zone, and ward leaderboards",
      "Citizen-led cleanups: team up by username, upload photo proof, get it reviewed",
      "Hotspot detection (DBSCAN) with a suggested infrastructure fix",
      "Accounts with email or Google, and a separate admin role",
    ],
  },
  {
    title: "Next",
    status: "next",
    items: [
      "Object storage for uploaded photos",
      "A location check on cleanup proof",
      "An offline report queue for poor connections",
      "Push notifications on status changes",
      "A measured accuracy score for the photo classifier",
      "A Kannada interface",
      "A richer admin review queue for cleanup proof",
      "Verified-volunteer badges and in-app coordination for cleanup crews",
    ],
  },
  {
    title: "Later",
    status: "later",
    items: [
      "More cities, once the Bengaluru-specific rules are configurable",
      "Integration with municipal complaint and work-order systems",
      "An analytics dashboard for civic bodies",
      "Ranked infrastructure recommendations from clustered reports",
      "Open civic-data exports",
      "Cleanup kits for volunteers, through a delivery partner",
      "Phone and OTP login",
    ],
  },
];

const DOT_CLASS: Record<Status, string> = {
  live: "bg-secondary",
  next: "bg-primary",
  later: "bg-muted",
};

const DOT_LABEL: Record<Status, string> = {
  live: "Live",
  next: "Next",
  later: "Later",
};

export default function RoadmapPage() {
  return (
    <div className="container-page max-w-5xl flex-1 py-6 sm:py-10 lg:py-14">
      <BackButton fallback="/" />
      <Reveal as="header">
        <SectionHeading
          eyebrow="What's live, what's next"
          title="From a working demo to city-scale action"
          description="Everything under 'Live today' runs end-to-end on demo data. Everything after it is planned, not built."
        />
      </Reveal>

      <div className="next-grid mt-8 grid gap-3 sm:mt-10 sm:gap-4 lg:grid-cols-3">
        {STAGES.map((stage) => (
          <section
            key={stage.title}
            className="next-card flex flex-col rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6"
          >
            <div className="flex items-center gap-2">
              <span
                className={`size-2 rounded-full ${DOT_CLASS[stage.status]}`}
                aria-hidden
              />
              <h2 className="text-base font-semibold tracking-tight sm:text-lg">
                {stage.title}
              </h2>
            </div>
            <ul className="mt-4 space-y-3">
              {stage.items.map((item) => (
                <li key={item} className="flex gap-3 text-sm leading-relaxed">
                  <span
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${DOT_CLASS[stage.status]}`}
                    aria-hidden
                  />
                  <span>
                    <span className="sr-only">{DOT_LABEL[stage.status]}: </span>
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <p className="mt-8 max-w-3xl text-sm leading-relaxed text-muted">
        A clean city isn&rsquo;t a one-time drive. It&rsquo;s a habit — and a
        habit needs a loop that closes. That&rsquo;s what Spotix is building
        toward.
      </p>
    </div>
  );
}
