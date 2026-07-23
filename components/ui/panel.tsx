import { cn } from "@/lib/utils";

export function Panel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-panel/80 shadow-[0_0_0_1px_rgba(45,212,191,0.03)] backdrop-blur-sm",
        className,
      )}
    >
      {children}
    </div>
  );
}
