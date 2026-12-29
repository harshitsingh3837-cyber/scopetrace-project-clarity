import { createFileRoute } from "@tanstack/react-router";
import { Ban, Check, CircleDashed, CircleHelp, Copy, Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const PAGE_DESCRIPTION =
  "Foundation of the ScopeTrace interface: semantic design tokens and reusable UI primitives.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ScopeTrace — Foundation" },
      { name: "description", content: PAGE_DESCRIPTION },
      { property: "og:title", content: "ScopeTrace — Foundation" },
      { property: "og:description", content: PAGE_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FoundationPage,
});

const SURFACE_TOKENS = [
  { name: "surface", swatch: "bg-surface" },
  { name: "surface-raised", swatch: "bg-surface-raised" },
  { name: "surface-sunken", swatch: "bg-surface-sunken" },
  { name: "ink", swatch: "bg-ink" },
  { name: "ink-muted", swatch: "bg-ink-muted" },
  { name: "rule", swatch: "bg-rule" },
  { name: "rule-strong", swatch: "bg-rule-strong" },
  { name: "link", swatch: "bg-link" },
  { name: "quote", swatch: "bg-quote" },
  { name: "quote-rule", swatch: "bg-quote-rule" },
] as const;

const STATUS_TOKENS = [
  {
    token: "status-confirmed",
    label: "Confirmed",
    icon: Check,
    className:
      "border-l-2 border-status-confirmed bg-status-confirmed-surface text-status-confirmed",
  },
  {
    token: "status-unclear",
    label: "Unclear",
    icon: CircleHelp,
    className: "border-l-2 border-status-unclear bg-status-unclear-surface text-status-unclear",
  },
  {
    token: "status-out-of-scope",
    label: "Out of scope",
    icon: Ban,
    className:
      "border-l-2 border-status-out-of-scope bg-status-out-of-scope-surface text-status-out-of-scope",
  },
  {
    token: "status-missing",
    label: "Missing decision",
    icon: CircleDashed,
    className:
      "border border-dashed border-status-missing bg-status-missing-surface text-status-missing",
  },
] as const;

const TYPE_SCALE = [
  { token: "text-display", sample: "Display", className: "font-display text-display" },
  { token: "text-title", sample: "Section title", className: "font-display text-title" },
  { token: "text-heading", sample: "Heading", className: "text-heading font-semibold" },
  { token: "text-body", sample: "Body text for interface copy.", className: "text-body" },
  {
    token: "text-small",
    sample: "Monospace, reserved for verbatim quotations.",
    className: "font-mono text-small",
  },
  {
    token: "text-label",
    sample: "LABEL",
    className: "text-label font-medium uppercase tracking-widest",
  },
] as const;

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="border-t border-rule py-10">
      <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
        <div>
          <h2 id={id} className="font-display text-title text-ink">
            {title}
          </h2>
          <p className="mt-2 text-small text-ink-muted">{description}</p>
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}

function Specimen({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="border border-rule bg-surface-raised">
      <p className="border-b border-rule px-4 py-2 text-label font-medium uppercase tracking-widest text-ink-muted">
        {name}
      </p>
      <div className="flex flex-wrap items-center gap-3 p-4">{children}</div>
    </div>
  );
}

function FoundationPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
      <header className="py-12">
        <p className="text-label font-medium uppercase tracking-widest text-ink-muted">
          Build step 1 · Foundation
        </p>
        <h1 className="mt-3 font-display text-display text-ink">Design tokens and primitives</h1>
        <p className="mt-4 max-w-2xl text-body text-ink-muted">
          This placeholder page shows the building blocks only. No product pages, domain types or
          API services exist yet. Use the theme button in the top bar to compare the light and dark
          token sets.
        </p>
      </header>

      <Section
        id="type"
        title="Type"
        description="Serif for titles, sans for interface text, monospace only for verbatim quotations and literal values."
      >
        <ul className="divide-y divide-rule border border-rule bg-surface-raised">
          {TYPE_SCALE.map((item) => (
            <li
              key={item.token}
              className="grid gap-1 px-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-baseline sm:gap-4"
            >
              <code className="font-mono text-label text-ink-muted">{item.token}</code>
              <span className={`min-w-0 text-ink ${item.className}`}>{item.sample}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="surfaces"
        title="Surface and ink"
        description="Paper surfaces, ink text and hairline rules. Every colour in the app comes from these tokens."
      >
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {SURFACE_TOKENS.map((token) => (
            <li key={token.name} className="border border-rule bg-surface-raised">
              <div className={`h-14 border-b border-rule ${token.swatch}`} />
              <code className="block truncate px-2 py-1.5 font-mono text-label text-ink">
                {token.name}
              </code>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="status"
        title="Status"
        description="Each classification is shown with colour, icon and label together. A missing decision is dashed because it has no client statement."
      >
        <ul className="grid gap-3 sm:grid-cols-2">
          {STATUS_TOKENS.map((status) => (
            <li
              key={status.token}
              data-testid="status-specimen"
              className={`flex items-center gap-2 px-3 py-2.5 ${status.className}`}
            >
              <status.icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate text-body font-medium">{status.label}</span>
              <code className="ml-auto shrink-0 font-mono text-label">{status.token}</code>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="quote"
        title="Quotation"
        description="The treatment reserved for verbatim client text, with whitespace and line breaks preserved."
      >
        <figure className="border-l-2 border-quote-rule bg-quote px-4 py-3">
          <blockquote className="whitespace-pre-wrap font-mono text-small text-quote-foreground">
            {
              "Specimen text only, not a client message.\n  Leading spaces and line breaks are kept exactly."
            }
          </blockquote>
          <figcaption className="mt-2 text-label text-ink-muted">
            quote · quote-foreground
          </figcaption>
        </figure>
      </Section>

      <Section
        id="primitives"
        title="Primitives"
        description="Reusable controls styled only through the tokens above."
      >
        <div className="grid gap-4">
          <Specimen name="Button">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="link">Link</Button>
            <Button size="sm" variant="outline">
              Small
            </Button>
            <Button disabled>Disabled</Button>
          </Specimen>

          <Specimen name="IconButton">
            <IconButton label="Edit">
              <Pencil />
            </IconButton>
            <IconButton label="Copy" variant="ghost">
              <Copy />
            </IconButton>
            <IconButton label="Delete" variant="destructive" size="icon-sm">
              <Trash2 />
            </IconButton>
          </Specimen>

          <Specimen name="Input · Textarea · Select">
            <div className="grid w-full gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="specimen-input">Text input</Label>
                <Input id="specimen-input" placeholder="Placeholder text" />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="specimen-select">Select</Label>
                <Select>
                  <SelectTrigger id="specimen-select">
                    <SelectValue placeholder="Choose an option" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="first">First option</SelectItem>
                    <SelectItem value="second">Second option</SelectItem>
                    <SelectItem value="third">Third option</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="specimen-textarea">Textarea</Label>
                <Textarea id="specimen-textarea" rows={3} placeholder="Multi-line text" />
              </div>
            </div>
          </Specimen>

          <Specimen name="Popover · Dialog · Tooltip · Toast">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">Open popover</Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-72">
                <p className="text-body font-medium text-ink">Popover</p>
                <p className="mt-1 text-small text-ink-muted">
                  Anchored panel for short supporting content.
                </p>
              </PopoverContent>
            </Popover>

            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline">Open dialog</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="font-display text-title">Dialog</DialogTitle>
                  <DialogDescription>
                    Modal surface for a decision that needs full attention.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Cancel</Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button>Confirm</Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline">Hover for tooltip</Button>
              </TooltipTrigger>
              <TooltipContent>Tooltip text</TooltipContent>
            </Tooltip>

            <Button
              variant="outline"
              onClick={() =>
                toast("Toast shown", { description: "Brief, non-blocking confirmation." })
              }
            >
              Show toast
            </Button>
          </Specimen>
        </div>
      </Section>
    </main>
  );
}
