"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { activityHref, legacyActivityAnchors } from "@/content/activities";

/**
 * Хуучин /uil-ajillagaa#rent гэх мэт холбоос (хадгалсан хаяг, хуучин бичлэг) ирвэл
 * тухайн дэд хуудас руу шилжүүлнэ. #хэсэг сервер рүү очдоггүй тул хөтөч дээр шалгана.
 */
export function LegacyAnchorRedirect() {
  const router = useRouter();
  useEffect(() => {
    const slug = legacyActivityAnchors[window.location.hash.slice(1)];
    if (slug) router.replace(activityHref(slug));
  }, [router]);
  return null;
}
