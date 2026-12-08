import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { admin } from "@/lib/areas";

export default function NotFound() {
  return (
    <Container className="flex max-w-[640px] flex-col gap-4 py-24">
      <h1 className="text-[28px] font-extrabold text-navy">Хуудас олдсонгүй</h1>
      <p className="text-muted">Таны хайсан хуудас устсан, эсвэл танд үүнийг харах эрх байхгүй байж магадгүй.</p>
      <Link href={admin()} className="font-semibold">
        ← Вэб админы нүүр руу буцах
      </Link>
    </Container>
  );
}
