import { MobileMenuButton } from "@/components/sidebar/MobileMenuButton";

export function Header({ title }: { title: string }) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 px-3 md:px-8">
      <MobileMenuButton />
      <h1 className="truncate text-base font-medium">{title}</h1>
    </header>
  );
}
