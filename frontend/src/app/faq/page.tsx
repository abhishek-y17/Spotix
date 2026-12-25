import type { Metadata } from "next";

import { BackButton } from "@/components/BackButton";
import { Reveal, SectionHeading } from "@/components/ui";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "The honest answers — on the AI, the data, the points, and cleanup integrity.",
};

const GROUPS: {
  title: string;
  items: { question: string; answer: string }[];
}[] = [
  {
    title: "About the project",
    items: [
      {
        question: "Is any of the data real?",
        answer:
          "No. Every demo user, report, and leaderboard entry is made up. The photos are illustrative street photos, not evidence of the reports they appear on.",
      },
      {
        question: "Where does it run today?",
        answer:
          "Bengaluru. Another city would need its ward boundaries, plus a few Bengaluru-specific rules made configurable. That is on the roadmap.",
      },
      {
        question: "Is Spotix open source?",
        answer:
          "Yes, under the MIT License. Code, design, translations, documentation, and testing are all welcome on GitHub.",
      },
    ],
  },
  {
    title: "Reporting an issue",
    items: [
      {
        question: "What does “Fill with AI” do?",
        answer:
          "Snap a photo and tap Fill with AI. An OpenAI vision model reads the image and drafts the whole report — issue type, severity, title, description, and suggested department. You can edit anything before submitting.",
      },
      {
        question: "What issue types can it classify?",
        answer:
          "Pothole, garbage dump, sewage, drainage, footpath, and a catch-all “other.”",
      },
      {
        question: "What happens after I submit a report?",
        answer:
          "It's matched to its ward, placed on the live map, and given a tracking code (BLR-XXXXXX) to follow from report to resolution. It is not sent to any government body.",
      },
      {
        question: "How is my location used?",
        answer:
          "Only to place the report: matched to a ward boundary and plotted on the map. If a device blocks precise location, Spotix falls back to an approximate Bengaluru location and says so.",
      },
      {
        question: "What are hotspots?",
        answer:
          "When reports cluster at one place, Spotix groups them (DBSCAN spatial clustering) and recommends an infrastructure intervention, like a community bin, there.",
      },
    ],
  },
  {
    title: "Points and cleanups",
    items: [
      {
        question: "How do I earn points?",
        answer:
          "Submitting a report earns 10; a report you filed getting resolved earns 5 more; completing and verifying a cleanup earns 30. Tiers: Rookie (0), Contributor (50), Guardian (200), Champion (500).",
      },
      {
        question: "How does a citizen cleanup work?",
        answer:
          "Open issues appear on the map. Accept one, clean it up, and upload proof. An admin reviews the photo before the report is marked resolved and points are awarded. Approved teammates earn points too.",
      },
      {
        question: "How do you stop fake cleanups?",
        answer:
          "An admin reviews every photo before points land, and points only go to real accounts. A location check on proof is planned. Points follow verified outcomes, not claims.",
      },
    ],
  },
  {
    title: "Under the hood",
    items: [
      {
        question: "Which AI model powers Fill with AI?",
        answer: "An OpenAI vision model, gpt-5.4-nano by default, called through the OpenAI API from the server.",
      },
      {
        question: "What's the tech stack?",
        answer:
          "Next.js/React frontend, Spring Boot (Java) API, PostgreSQL + PostGIS, Supabase auth, MapLibre GL map, and a Python (FastAPI) service running the OpenAI vision classification.",
      },
      {
        question: "Was this really built with Codex?",
        answer:
          "Yes. The competition build was developed with Codex and the classifier is powered by an OpenAI vision model. Disclosed openly, not hidden.",
      },
    ],
  },
];

function Chevron() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="faq-chevron size-5 text-muted"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export default function FaqPage() {
  return (
    <div className="container-page max-w-4xl flex-1 py-6 sm:py-10 lg:py-14">
      <BackButton fallback="/" />
      <Reveal as="header">
        <SectionHeading
          eyebrow="Questions"
          title="How Spotix works"
          description="The honest answers — on the AI, the data, the points, and cleanup integrity."
        />
      </Reveal>

      <div className="mt-8 grid gap-3 sm:mt-10 sm:gap-4">
        {GROUPS.map((group, groupIndex) => (
          <Reveal
            as="section"
            key={group.title}
            className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6"
          >
            <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">
              {group.title}
            </h2>
            <div className="mt-2 divide-y divide-border">
              {group.items.map((item, itemIndex) => (
                <details
                  key={item.question}
                  className="faq-item group"
                  // First question of the first group starts open so the page
                  // never looks like a wall of closed rows.
                  open={groupIndex === 0 && itemIndex === 0}
                >
                  <summary className="flex items-center justify-between gap-4 py-4 text-sm font-semibold tracking-tight transition-colors hover:text-primary sm:text-base">
                    {item.question}
                    <Chevron />
                  </summary>
                  <p className="pb-4 text-sm leading-relaxed text-muted sm:text-base">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
