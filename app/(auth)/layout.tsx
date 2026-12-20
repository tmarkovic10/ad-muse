import { Box, Tag } from "lucide-react";
import { TopNav } from "@/components/ui/top-nav";

const icon = { "aria-hidden": true, strokeWidth: 1.75 } as const;

/** Sign in and sign up: the signed-out header, then the page. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-6 p-4 md:p-6 lg:gap-10">
      <TopNav
        links={[
          { href: "/", label: "Studio", icon: <Box {...icon} /> },
          { href: "/pricing", label: "Pricing", icon: <Tag {...icon} /> },
        ]}
      />
      <main className="flex flex-1 flex-col lg:px-2">{children}</main>
    </div>
  );
}
