import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      <div className="flex justify-end p-3">
        <ThemeToggle />
      </div>
      <main
        id="conteudo"
        className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 pb-16"
      >
        <div className="mb-8 flex flex-col items-center gap-3">
          <Logo size={56} />
          <span className="text-2xl font-semibold">LisBOT</span>
        </div>
        {children}
      </main>
    </div>
  );
}
