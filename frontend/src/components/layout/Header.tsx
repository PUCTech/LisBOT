import { MobileMenuButton } from "@/components/sidebar/MobileMenuButton";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export function Header({ title }: { title: string }) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 px-3 md:px-8">
      <MobileMenuButton />
      <h1 className="min-w-0 flex-1 truncate text-base font-medium">{title}</h1>
      {/* No canto superior direito, como nas telas de login e cadastro. */}
      <ThemeToggle />
    </header>
  );
}
