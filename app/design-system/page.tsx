import Image from "next/image";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import {
  Box,
  ChevronDown,
  Download,
  Ellipsis,
  House,
  ImageIcon,
  LogOut,
  Mail,
  Pencil,
  Plus,
  Send,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import { ActionCard } from "@/components/ui/action-card";
import { Avatar } from "@/components/ui/avatar";
import { Barcode } from "@/components/ui/barcode";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ChipGroup } from "@/components/ui/chip-group";
import { CornerFrame } from "@/components/ui/corner-frame";
import { cx, focusRing } from "@/components/ui/cx";
import { Glow } from "@/components/ui/glow";
import { IconButton } from "@/components/ui/icon-button";
import { ImageTile } from "@/components/ui/image-tile";
import { FileDrop } from "@/components/ui/file-drop";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NavItem } from "@/components/ui/nav-item";
import { Panel } from "@/components/ui/panel";
import { PasswordInput } from "@/components/ui/password-input";
import { Pill } from "@/components/ui/pill";
import { Swatch } from "@/components/ui/swatch";
import { TopNav } from "@/components/ui/top-nav";
import { ConfirmDemo, FavoriteDemo, SheetDemo } from "./demos";
import { palette, placeholders, proposedColors } from "./placeholders";
import { ProfileDemos } from "./profile-demos";
import { SpacingScale } from "./spacing-scale";
import { StudioDemos } from "./studio-demos";
import { TypeSpecimen } from "./type-specimen";

export const metadata = { title: "Design system · AdMuse" };

const icon = { strokeWidth: 1.75, "aria-hidden": true } as const;

/** The header's account trigger at rest. The studio passes Clerk's UserButton instead. */
function AvatarTrigger() {
  return (
    <span className="flex items-center gap-2">
      <Avatar src={placeholders.avatar} alt="" size={36} className="lg:size-12" />
      <ChevronDown aria-hidden className="hidden size-5 lg:block" strokeWidth={1.75} />
    </span>
  );
}

const ASPECTS = [
  { value: "1:1", label: "1:1" },
  { value: "4:5", label: "4:5" },
  { value: "16:9", label: "16:9" },
];

const SECTIONS = [
  { href: "#components", label: "Components" },
  { href: "#tokens", label: "Tokens" },
  { href: "#patterns", label: "Patterns" },
  { href: "#states", label: "Guidelines" },
];

export default function DesignSystemPage() {
  // Development only. Production answers 404.
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex w-full max-w-362 flex-col gap-5 px-4 py-4 md:px-6 md:py-5">
      <TopNav
        plan="pro"
        left={187}
        account={<AvatarTrigger />}
        links={[
          { href: "/design-system#studio", label: "Studio", icon: <Box {...icon} /> },
          { href: "/design-system", label: "Pricing", icon: <Tag {...icon} />, active: true },
        ]}
      />

      <Hero />

      <div id="tokens" className="grid scroll-mt-6 gap-5 lg:grid-cols-[5fr_7fr]">
        <Panel title="Color palette">
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-5">
            {palette.map((color) => (
              <Swatch key={color.name} {...color} />
            ))}
          </div>
        </Panel>
        <Panel title="Typography">
          <TypeSpecimen />
        </Panel>
      </div>

      <div id="components" className="grid scroll-mt-6 gap-5 md:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1fr_1fr]">
        <Panel title="Buttons">
          <div className="grid grid-cols-[1.1fr_1fr] gap-3">
            <Button variant="primary" icon={<Sparkles {...icon} className="size-4.5" />}>Primary</Button>
            <Button variant="action" icon={<Zap {...icon} className="size-4.5" />}>Action</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="secondary" icon={<Download {...icon} className="size-4.5" />}>Export</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="secondary" icon={<Plus {...icon} className="size-4.5" />}>Add</Button>
          </div>
        </Panel>

        <Panel title="Pills / Tags">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-3">
              <Pill variant="pro">Pro</Pill>
              <Pill variant="free">Free</Pill>
              <Pill variant="new">New</Pill>
            </div>
            <div className="flex flex-wrap gap-2">
              <Pill variant="ai">AI enhanced</Pill>
              <Pill variant="generated">Generated</Pill>
            </div>
            <ChipGroup label="Aspect ratio" options={ASPECTS} defaultValue="1:1" />
          </div>
        </Panel>

        <Panel title="Form elements">
          <form className="flex flex-col gap-3">
            <Input label="Email address" type="email" placeholder="Email address" icon={<Mail {...icon} />} />
            <PasswordInput label="Password" placeholder="Password" defaultValue="admuse26" />
            <Checkbox label="Remember me" defaultChecked className="mt-1" />
          </form>
        </Panel>

        <Panel title="Cards / Containers">
          <ActionCard
            className="lg:-mx-3"
            href="/design-system#components"
            icon={<ImageIcon {...icon} />}
            title="Generate Ad"
            description="Create product ads with AI."
          />
        </Panel>
      </div>

      <div id="patterns" className="grid scroll-mt-6 gap-5 md:grid-cols-2 lg:grid-cols-[1.35fr_0.95fr_1.1fr_1.1fr]">
        <Panel title="Image styles">
          <div className="grid h-34 grid-cols-[1.2fr_1fr_0.9fr] gap-2.5">
            <ImageTile src={placeholders.perfume} alt="Perfume ad (sample photo)" sizes="160px" />
            <ImageTile src={placeholders.sneaker} alt="Sneaker ad (sample photo)" sizes="140px" />
            <ImageTile src={placeholders.coffee} alt="Coffee ad (sample photo)" sizes="120px" />
          </div>
        </Panel>

        <Panel title="Navigation">
          <nav aria-label="Account" className="flex flex-col gap-2">
            <NavItem href="/design-system#patterns" active icon={<House {...icon} />}>Home</NavItem>
            <NavItem href="/design-system#patterns" icon={<Zap {...icon} />}>Plan &amp; Billing</NavItem>
            <NavItem href="/design-system#patterns" icon={<SlidersHorizontal {...icon} />}>Preferences</NavItem>
            <NavItem href="/design-system#patterns" icon={<LogOut {...icon} />}>Sign Out</NavItem>
          </nav>
        </Panel>

        <Panel title="Other elements">
          <div className="flex flex-wrap gap-3">
            <IconButton label="Upload" icon={<Upload {...icon} />} />
            <IconButton label="Download" icon={<Download {...icon} />} />
            <IconButton label="Edit" icon={<Pencil {...icon} />} />
            <IconButton label="Delete" icon={<Trash2 {...icon} />} />
            <FavoriteDemo />
          </div>
          <hr className="my-5 border-line-soft" />
          <div className="flex items-center justify-between gap-4">
            <CornerFrame className="size-19" />
            <Barcode />
          </div>
        </Panel>

        <Panel title={<>Spacing <span className="font-sans text-base font-normal normal-case">(8pt system)</span></>}>
          <SpacingScale />
        </Panel>
      </div>

      <States />
    </main>
  );
}

function Hero() {
  return (
    <CornerFrame className="overflow-hidden px-6 py-10 md:px-10 lg:py-6">
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[1fr_28rem_12rem] lg:gap-14">
        <div className="relative isolate py-4 lg:pl-20">
          <span aria-hidden className="absolute -left-16 -top-20 -z-10 hidden size-82 rounded-full border border-line-soft lg:block" />
          <Glow className="-left-16 top-36 -z-10" />
          <Glow className="-right-8 top-10 -z-10 lg:right-0" />
          <h1 className="font-display text-display-sm uppercase md:text-display">
            Design
            <br />
            System
          </h1>
          <p className="mt-5 font-mono text-sm uppercase tracking-eyebrow md:text-base lg:whitespace-nowrap">The visual language of AdMuse</p>
        </div>

        <div className="relative aspect-video overflow-hidden rounded-xl bg-mint lg:aspect-auto lg:h-62">
          <Image
            src={placeholders.hero}
            alt="Skincare ad for the hero (sample photo)"
            fill
            priority
            sizes="(min-width: 1024px) 448px, 100vw"
            className="object-cover object-[50%_45%]"
          />
        </div>

        <div className="flex items-center justify-between gap-6">
          <nav aria-label="On this page" className="min-w-0">
            <ul className="-mx-1 flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-2.5 lg:overflow-visible">
              {SECTIONS.map((s) => (
                <li key={s.href}>
                  <a
                    href={s.href}
                    className={cx("block whitespace-nowrap rounded-sm px-1 font-mono text-base uppercase tracking-label transition hovered:text-teal-deep md:text-lg", focusRing)}
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
            <span aria-hidden className="mt-5 hidden h-0.75 w-20 rounded-full bg-teal lg:block" />
          </nav>
          <Barcode orientation="vertical" className="hidden lg:flex" />
        </div>
      </div>
    </CornerFrame>
  );
}

function StateCell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 max-w-full flex-col items-start gap-2">
      {children}
      <span className="font-mono text-xs uppercase text-ink-muted">{label}</span>
    </div>
  );
}

function StateRow({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 border-t border-line-soft py-5 first:border-t-0 first:pt-0 md:grid-cols-[10rem_minmax(0,1fr)]">
      <h3 className="font-display text-lg font-semibold uppercase">{name}</h3>
      <div className="flex flex-wrap items-start gap-x-5 gap-y-4">{children}</div>
    </div>
  );
}

const UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"];

const RADII = [
  { name: "sm · 6", className: "rounded-sm" },
  { name: "md · 10", className: "rounded-md" },
  { name: "lg · 16", className: "rounded-lg" },
  { name: "xl · 24", className: "rounded-xl" },
  { name: "full", className: "rounded-full" },
];

function States() {
  const variants = ["primary", "action", "secondary", "ghost"] as const;
  return (
    <div id="states" className="grid scroll-mt-6 gap-5">
      <Panel title="States">
        <StateRow name="Button">
          {variants.map((v) => (
            <div key={v} className="flex flex-wrap gap-x-4 gap-y-3">
              <StateCell label={`${v}`}><Button variant={v}>{v}</Button></StateCell>
              <StateCell label="hover"><Button variant={v} data-hover>{v}</Button></StateCell>
              <StateCell label="focus"><Button variant={v} data-focus>{v}</Button></StateCell>
              <StateCell label="loading"><Button variant={v} loading>{v}</Button></StateCell>
              <StateCell label="disabled"><Button variant={v} disabled>{v}</Button></StateCell>
            </div>
          ))}
          <StateCell label="lg (pricing)"><Button variant="action" size="lg" iconRight={<span aria-hidden>→</span>}>Upgrade to Pro</Button></StateCell>
          <StateCell label="lg secondary"><Button variant="secondary" size="lg">Get Started</Button></StateCell>
          <StateCell label="sm"><Button variant="action" size="sm" icon={<Sparkles {...icon} className="size-4" />}>Generate</Button></StateCell>
        </StateRow>

        <StateRow name="Panel">
          <StateCell label="default"><Panel>Panel</Panel></StateCell>
          <StateCell label="outlined (pricing)"><Panel variant="outlined">Panel</Panel></StateCell>
        </StateRow>

        <StateRow name="Icon button">
          <StateCell label="default"><IconButton label="Edit" icon={<Pencil {...icon} />} /></StateCell>
          <StateCell label="hover"><IconButton label="Edit" icon={<Pencil {...icon} />} data-hover /></StateCell>
          <StateCell label="focus"><IconButton label="Edit" icon={<Pencil {...icon} />} data-focus /></StateCell>
          <StateCell label="pressed"><FavoriteDemo initial /></StateCell>
          <StateCell label="disabled"><IconButton label="Edit" icon={<Pencil {...icon} />} disabled /></StateCell>
          <StateCell label="round"><IconButton label="Upload" variant="round" icon={<Upload {...icon} />} /></StateCell>
          <StateCell label="plain"><IconButton label="Chat options" variant="plain" icon={<Ellipsis {...icon} />} /></StateCell>
          <StateCell label="plain hover"><IconButton label="Chat options" variant="plain" icon={<Ellipsis {...icon} />} data-hover /></StateCell>
          <StateCell label="plain disabled"><IconButton label="Chat options" variant="plain" icon={<Ellipsis {...icon} />} disabled /></StateCell>
        </StateRow>

        <StateRow name="Chips">
          <StateCell label="selected, unselected, disabled (arrow keys move)">
            <ChipGroup
              label="Aspect ratio with a disabled choice"
              options={[...ASPECTS.slice(0, 2), { value: "16:9", label: "16:9", disabled: true }]}
              defaultValue="4:5"
            />
          </StateCell>
        </StateRow>

        <StateRow name="Input">
          <StateCell label="default"><Input label="Email" placeholder="Email address" icon={<Mail {...icon} />} className="w-64" /></StateCell>
          <StateCell label="hover"><Input label="Email" placeholder="Email address" icon={<Mail {...icon} />} className="w-64" data-hover /></StateCell>
          <StateCell label="focus"><Input label="Email" placeholder="Email address" icon={<Mail {...icon} />} className="w-64" data-focus /></StateCell>
          <StateCell label="error"><Input label="Email" defaultValue="toni@" icon={<Mail {...icon} />} className="w-64" error="Enter a valid email address." /></StateCell>
          <StateCell label="disabled"><Input label="Email" placeholder="Email address" icon={<Mail {...icon} />} className="w-64" disabled /></StateCell>
          <StateCell label="pill (composer)"><Input label="Describe your next edit" shape="pill" placeholder="Describe your next edit…" icon={<Plus {...icon} />} trailing={<IconButton label="Send" variant="plain" icon={<Send {...icon} />} />} className="w-80 max-w-full" /></StateCell>
          <StateCell label="pill focus"><Input label="Describe your next edit" shape="pill" placeholder="Describe your next edit…" icon={<Plus {...icon} />} trailing={<IconButton label="Send" variant="plain" icon={<Send {...icon} />} />} className="w-80 max-w-full" data-focus /></StateCell>
        </StateRow>

        <StateRow name="Textarea">
          <StateCell label="default"><Textarea label="Describe the ad" placeholder="Describe the ad you want…" limit={500} className="w-72 max-w-full" /></StateCell>
          <StateCell label="focus"><Textarea label="Describe the ad" placeholder="Describe the ad you want…" limit={500} className="w-72 max-w-full" data-focus /></StateCell>
          <StateCell label="over the limit"><Textarea label="Describe the ad" defaultValue={"Soft light. ".repeat(42)} limit={500} rows={3} className="w-72 max-w-full" /></StateCell>
          <StateCell label="error"><Textarea label="Describe the ad" limit={500} className="w-72 max-w-full" error="Describe the ad you want." /></StateCell>
          <StateCell label="disabled"><Textarea label="Describe the ad" placeholder="Describe the ad you want…" limit={500} className="w-72 max-w-full" disabled /></StateCell>
        </StateRow>

        <StateRow name="File drop">
          <StateCell label="default (try a file)"><FileDrop label="Product photo" accept={UPLOAD_TYPES} maxBytes={10 * 1024 * 1024} hint="JPG, PNG or WebP, up to 10 MB." className="w-80 max-w-full" /></StateCell>
          <StateCell label="drag over"><FileDrop label="Product photo" accept={UPLOAD_TYPES} maxBytes={10 * 1024 * 1024} hint="JPG, PNG or WebP, up to 10 MB." className="w-80 max-w-full" defaultDragOver /></StateCell>
          <StateCell label="chosen"><FileDrop label="Product photo" accept={UPLOAD_TYPES} maxBytes={10 * 1024 * 1024} hint="JPG, PNG or WebP, up to 10 MB." className="w-80 max-w-full" defaultPreview={{ url: placeholders.perfume, name: "perfume-bottle.png" }} /></StateCell>
          <StateCell label="uploading"><FileDrop label="Product photo" accept={UPLOAD_TYPES} maxBytes={10 * 1024 * 1024} hint="JPG, PNG or WebP, up to 10 MB." className="w-80 max-w-full" status="uploading" defaultPreview={{ url: placeholders.perfume, name: "perfume-bottle.png" }} /></StateCell>
          <StateCell label="uploaded"><FileDrop label="Product photo" accept={UPLOAD_TYPES} maxBytes={10 * 1024 * 1024} hint="JPG, PNG or WebP, up to 10 MB." className="w-80 max-w-full" status="done" defaultPreview={{ url: placeholders.perfume, name: "perfume-bottle.png" }} /></StateCell>
          <StateCell label="upload failed"><FileDrop label="Product photo" accept={UPLOAD_TYPES} maxBytes={10 * 1024 * 1024} hint="JPG, PNG or WebP, up to 10 MB." className="w-80 max-w-full" status="failed" error="That photo didn't upload. Try again." defaultPreview={{ url: placeholders.perfume, name: "perfume-bottle.png" }} /></StateCell>
          <StateCell label="error"><FileDrop label="Product photo" accept={UPLOAD_TYPES} maxBytes={10 * 1024 * 1024} hint="JPG, PNG or WebP, up to 10 MB." className="w-80 max-w-full" error="Add a product photo." /></StateCell>
          <StateCell label="disabled"><FileDrop label="Product photo" accept={UPLOAD_TYPES} maxBytes={10 * 1024 * 1024} hint="JPG, PNG or WebP, up to 10 MB." className="w-80 max-w-full" disabled /></StateCell>
        </StateRow>

        <StateRow name="Sheet">
          <StateCell label="closed, click to open"><SheetDemo /></StateCell>
        </StateRow>

        <StateRow name="Confirm dialog">
          <StateCell label="click to open"><ConfirmDemo /></StateCell>
          <StateCell label="working, stays open 3 s"><ConfirmDemo result="slow" /></StateCell>
          <StateCell label="failed"><ConfirmDemo result="error" /></StateCell>
        </StateRow>

        <StateRow name="Checkbox">
          <StateCell label="unchecked"><Checkbox label="Remember me" /></StateCell>
          <StateCell label="checked"><Checkbox label="Remember me" defaultChecked /></StateCell>
          <StateCell label="focus"><Checkbox label="Remember me" data-focus /></StateCell>
          <StateCell label="disabled"><Checkbox label="Remember me" disabled /></StateCell>
          <StateCell label="disabled checked"><Checkbox label="Remember me" disabled defaultChecked /></StateCell>
        </StateRow>

        <StateRow name="Nav item">
          <StateCell label="active"><NavItem href="/design-system#states" active icon={<House {...icon} />} className="w-56">Home</NavItem></StateCell>
          <StateCell label="default"><NavItem href="/design-system#states" icon={<Zap {...icon} />} className="w-56">Plan &amp; Billing</NavItem></StateCell>
          <StateCell label="hover"><NavItem href="/design-system#states" icon={<Zap {...icon} />} className="w-56" data-hover>Plan &amp; Billing</NavItem></StateCell>
          <StateCell label="focus"><NavItem href="/design-system#states" icon={<Zap {...icon} />} className="w-56" data-focus>Plan &amp; Billing</NavItem></StateCell>
        </StateRow>

        <StateRow name="Action card">
          <StateCell label="default"><ActionCard href="/design-system#states" icon={<ImageIcon {...icon} />} title="Generate Ad" description="Create product ads with AI." className="w-72 max-w-full" /></StateCell>
          <StateCell label="hover"><ActionCard href="/design-system#states" icon={<ImageIcon {...icon} />} title="Generate Ad" description="Create product ads with AI." className="w-72 max-w-full" data-hover /></StateCell>
          <StateCell label="focus"><ActionCard href="/design-system#states" icon={<ImageIcon {...icon} />} title="Generate Ad" description="Create product ads with AI." className="w-72 max-w-full" data-focus /></StateCell>
        </StateRow>

        <StateRow name="Image tile">
          <StateCell label="default"><ImageTile src={placeholders.perfume} alt="Perfume ad (sample photo)" sizes="128px" className="size-32" /></StateCell>
          <StateCell label="selected"><ImageTile src={placeholders.perfume} alt="Perfume ad (sample photo)" sizes="128px" className="size-32" selected /></StateCell>
        </StateRow>

        <StateRow name="Header">
          <StateCell label="Free">
            <TopNav
              plan="free"
              left={8}
              account={<AvatarTrigger />}
              className="w-full max-w-5xl"
              links={[
                { href: "/design-system#states", label: "Studio", icon: <Box {...icon} />, active: true },
                { href: "/design-system#states", label: "Pricing", icon: <Tag {...icon} /> },
              ]}
            />
          </StateCell>
          <StateCell label="Team">
            <TopNav
              plan="team"
              left={412}
              account={<AvatarTrigger />}
              className="w-full max-w-5xl"
              links={[
                { href: "/design-system#states", label: "Studio", icon: <Box {...icon} />, active: true },
                { href: "/design-system#states", label: "Pricing", icon: <Tag {...icon} /> },
              ]}
            />
          </StateCell>
          <StateCell label="team with no plan">
            <TopNav
              plan="unpaid"
              left={0}
              account={<AvatarTrigger />}
              className="w-full max-w-5xl"
              links={[
                { href: "/design-system#states", label: "Studio", icon: <Box {...icon} />, active: true },
                { href: "/design-system#states", label: "Pricing", icon: <Tag {...icon} /> },
              ]}
            />
          </StateCell>
        </StateRow>
      </Panel>

      <StudioDemos />
      <ProfileDemos />

      <Panel title="More tokens">
        <StateRow name="Proposed colors">
          <div className="grid w-full grid-cols-3 gap-4 sm:grid-cols-6">
            {proposedColors.map((c) => (
              <Swatch key={c.name} {...c} />
            ))}
          </div>
        </StateRow>
        <StateRow name="Radii">
          {RADII.map((r) => (
            <StateCell key={r.name} label={r.name}>
              <span className={cx("block size-16 border border-ink bg-mint", r.className)} />
            </StateCell>
          ))}
        </StateRow>
        <StateRow name="Fonts">
          <StateCell label="display · Space Grotesk"><span className="font-display text-h2 font-bold">AdMuse 240</span></StateCell>
          <StateCell label="sans · Inter"><span className="font-sans text-h2">AdMuse 240</span></StateCell>
          <StateCell label="mono · Space Mono (labels)"><span className="font-mono text-h2">ADMUSE 240</span></StateCell>
        </StateRow>
        <StateRow name="Glow">
          <StateCell label="streak · blur-glow">
            <span className="relative block h-24 w-56 overflow-hidden"><Glow className="left-4 top-10" /></span>
          </StateCell>
          <StateCell label="shadow-glow">
            <span className="block size-16 rounded-md bg-mint shadow-glow" />
          </StateCell>
        </StateRow>
      </Panel>
    </div>
  );
}
