import { iconUrl } from "@/data/game";
import { cn } from "@/lib/utils";

/** Иконка из архива игры (32×32). Показывается в натуральном размере или кратно, без размытия. */
export function GameIcon({ id, size = 32, className }: { id: number | null | undefined; size?: 24 | 32 | 64; className?: string }) {
  if (id == null) return null;
  return (
    <img
      src={iconUrl(id)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      draggable={false}
      className={cn("shrink-0 select-none [image-rendering:pixelated]", className)}
    />
  );
}
