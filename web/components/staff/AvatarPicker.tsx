"use client";

import { useRef, useState, useTransition } from "react";
import { setMyPhoto } from "@/app/portal/actions";
import { cn } from "@/lib/cn";
import { StaffAvatar } from "./Avatar";

/**
 * Порталын толгой дахь өөрийн зураг: дарахад цэс гарна (зураг солих, хасах).
 * Зураггүй бол шууд зураг сонгох цонх нээгдэнэ.
 */
export function AvatarPicker({ name, src }: { name: string; src: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function send(fd: FormData) {
    setError(null);
    setOpen(false);
    start(async () => {
      try {
        const res = await setMyPhoto(fd);
        if (res?.error) setError(res.error);
      } catch {
        setError("Зураг хадгалагдсангүй. Зургийн хэмжээ 4 MB-аас бага эсэхийг шалгаад дахин оролдоно уу.");
      }
    });
  }

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const fd = new FormData();
    fd.set("photo_file", file);
    send(fd);
  }

  function remove() {
    if (!confirm("Зургийг хасах уу?")) return;
    const fd = new FormData();
    fd.set("remove", "1");
    send(fd);
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => (src ? setOpen((o) => !o) : input.current?.click())}
        disabled={pending}
        title={src ? "Зургаа солих" : "Зураг оруулах"}
        aria-label={src ? "Зургаа солих" : "Зураг оруулах"}
        aria-expanded={src ? open : undefined}
        className="group relative block rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      >
        <StaffAvatar name={name} src={src} className={cn(pending && "opacity-50")} />
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full border-2 border-white bg-blue text-[10px] text-white opacity-80 group-hover:opacity-100"
        >
          ✎
        </span>
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pick} />
      {open && (
        <div className="absolute top-full left-0 z-20 mt-2 flex w-44 flex-col rounded-[10px] border border-line bg-white p-1 text-sm shadow-lg">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              input.current?.click();
            }}
            className="rounded-[8px] px-3 py-2 text-left font-semibold text-navy hover:bg-soft"
          >
            Зураг солих
          </button>
          <button type="button" onClick={remove} className="rounded-[8px] px-3 py-2 text-left font-semibold text-[#c62828] hover:bg-[#fdecea]">
            Зураг хасах
          </button>
        </div>
      )}
      {(pending || error) && (
        <p
          role={error ? "alert" : "status"}
          className={cn(
            "absolute top-full left-0 z-20 mt-2 w-64 rounded-[10px] px-3 py-2 text-xs font-semibold shadow",
            error ? "bg-[#fdecea] text-[#c62828]" : "bg-white text-muted",
          )}
        >
          {error ?? "Зураг хадгалж байна…"}
        </p>
      )}
    </div>
  );
}
