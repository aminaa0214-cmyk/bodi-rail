import Image from "next/image";
import type { NewsArticle } from "@/lib/data";
import { Card, CardText, CardTitle, stretchedLink } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { LinkArrow } from "@/components/ui/LinkArrow";

export function NewsCard({ article }: { article: NewsArticle }) {
  const href = `/medee/${article.slug}`;
  return (
    <Card
      interactive
      media={
        <Image
          src={article.cover.src}
          alt=""
          width={article.cover.width}
          height={article.cover.height}
          sizes="(max-width: 900px) 100vw, 420px"
          className="h-[200px] w-full object-cover"
          style={{ objectPosition: article.cover.position ?? "center" }}
        />
      }
    >
      <time className="text-[12px] text-muted" dateTime={article.date.replaceAll(".", "-")}>
        {article.date}
      </time>
      <CardTitle className="text-[17px]">{article.title}</CardTitle>
      <CardText>
        {/* 3 мөрөөр тайрна: картууд ижил өндөртэй, «Дэлгэрэнгүй» текстийнхээ ойр, нэг шугаманд байна. Бүтэн текст мэдээний хуудсанд. */}
        <p className="line-clamp-3">{article.excerpt}</p>
      </CardText>
      {/* Картын аль ч хэсгийг дарахад мэдээ рүү орно */}
      <LinkArrow href={href} className={cn("mt-auto", stretchedLink)}>
        Дэлгэрэнгүй
      </LinkArrow>
    </Card>
  );
}
