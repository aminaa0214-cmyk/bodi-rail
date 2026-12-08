"use client";

import { useEffect } from "react";
import { markNotificationsRead } from "@/app/portal/timesheet-actions";

/** Мэдэгдлийн хуудсыг нээхэд уншаагүй мэдэгдлүүдийг уншсан болгоно */
export function MarkRead() {
  useEffect(() => {
    void markNotificationsRead();
  }, []);
  return null;
}
