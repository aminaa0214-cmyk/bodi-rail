import { cn } from "@/lib/cn";

const variants = {
  plain: "",
  bordered: "border border-ph",
  dashed: "border-2 border-dashed border-[#9fb3c8] bg-soft",
} as const;

type CardProps = {
  variant?: keyof typeof variants;
  /** Жижиг карт (түрээсийн 4 багана) */
  compact?: boolean;
  /** Картын дээд хэсгийн зураг */
  media?: React.ReactNode;
  /**
   * Картыг бүхэлд нь дарагддаг болгоно (Law of Uniform Connectedness): курсор очиход бага зэрэг өргөгдөнө.
   * Карт доторх нэг холбоост `stretchedLink` класс өгнө — түүний ::after давхарга картыг бүтэн бүрхэнэ.
   */
  interactive?: boolean;
  className?: string;
  children: React.ReactNode;
};

/** Картыг бүтэн бүрхэх холбоос (interactive карт дотор) */
export const stretchedLink = "after:absolute after:inset-0 after:content-['']";

export function Card({ variant = "plain", compact, media, interactive, className, children }: CardProps) {
  return (
    <article
      className={cn(
        "flex flex-col overflow-hidden rounded-card bg-white",
        variants[variant],
        interactive &&
          "relative transition-[translate,box-shadow] duration-200 hover:shadow-[0_12px_32px_rgba(10,40,80,.12)] motion-safe:hover:-translate-y-1",
        className,
      )}
    >
      {media}
      <div className={cn("flex flex-1 flex-col", compact ? "gap-2.5 p-[22px]" : "gap-3 p-7")}>{children}</div>
    </article>
  );
}

export function CardTitle({ compact, className, children }: { compact?: boolean; className?: string; children: React.ReactNode }) {
  return <h3 className={cn("font-bold", compact ? "text-[17px]" : "text-2xl", className)}>{children}</h3>;
}

export function CardText({ children }: { children: React.ReactNode }) {
  return <div className="text-[14px] leading-[1.6] text-muted">{children}</div>;
}
