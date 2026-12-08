"use client";

import { createContext, useContext, useState, useTransition } from "react";
import type { StaffResult } from "@/app/portal/actions";
import { cn } from "@/lib/cn";
import { compressImage } from "@/lib/compress-image";

const PendingContext = createContext<string | null>(null);

/**
 * Дотоод системийн маягт. Дарсан товчны name/value-г FormData-д нэмж Server Action-ийг дуудна.
 * Алдаа гарвал бөглөсөн утгууд хэвээр үлдэнэ. Амжилттай бол Server Action өөрөө шилжүүлнэ.
 */
export function ActionForm({
  action,
  className,
  children,
}: {
  action: (formData: FormData) => Promise<StaffResult>;
  className?: string;
  children: React.ReactNode;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter?.dataset.validate !== "false" && !form.reportValidity()) return;
    const data = new FormData(form, submitter);
    setError(null);
    setPendingKey(submitter?.value || "submit");
    startTransition(async () => {
      try {
        // Зургийг илгээхээс өмнө шахна (Server Action 4.5 MB-аас ихийг хүлээж авдаггүй)
        for (const [key, value] of [...data.entries()]) {
          if (value instanceof File && value.size > 0 && value.type.startsWith("image/")) {
            data.set(key, await compressImage(value, 1200, 300 * 1024));
          }
        }
        const result = await action(data);
        if (result?.error) setError(result.error);
      } catch (err) {
        // redirect() нь алдаа шидэж шилжилт хийдэг тул түүнийг дахин шиднэ
        if (err instanceof Error && err.message.includes("NEXT_REDIRECT")) throw err;
        setError("Хадгалахад алдаа гарлаа. Интернэт холболтоо шалгаад дахин оролдоно уу.");
      } finally {
        setPendingKey(null);
      }
    });
  }

  return (
    <PendingContext.Provider value={pendingKey}>
      <form onSubmit={handleSubmit} className={cn("flex flex-col gap-5", className)}>
        {children}
        {error && (
          <p role="alert" className="rounded-[10px] bg-[#fdecea] px-4 py-3 text-sm font-semibold text-[#c62828]">
            {error}
          </p>
        )}
      </form>
    </PendingContext.Provider>
  );
}

const tones = {
  primary: "bg-blue text-white hover:bg-blue-dark",
  ok: "bg-[#1b7a3a] text-white hover:opacity-90",
  warn: "border border-[#9a5b00]/50 text-[#9a5b00] hover:bg-[#fff4e0]",
  danger: "border border-[#c62828]/40 text-[#c62828] hover:bg-[#fdecea]",
  ghost: "border border-line text-navy hover:bg-soft",
} as const;

/** Маягтын товч. value нь Server Action-д "action" нэрээр очно (name-ийг өөрчилж болно). */
export function SubmitButton({
  children,
  value = "submit",
  name = "action",
  tone = "primary",
  skipValidation,
  className,
}: {
  children: React.ReactNode;
  value?: string;
  name?: string;
  tone?: keyof typeof tones;
  /** Татгалзах, цуцлах зэрэгт заавал талбарыг шалгахгүй */
  skipValidation?: boolean;
  className?: string;
}) {
  const pending = useContext(PendingContext);
  return (
    <button
      type="submit"
      name={name}
      value={value}
      data-validate={skipValidation ? "false" : undefined}
      disabled={pending !== null}
      className={cn(
        "inline-flex min-h-11 items-center justify-center rounded-[10px] px-5 text-[15px] font-semibold disabled:cursor-wait disabled:opacity-60",
        tones[tone],
        className,
      )}
    >
      {pending === value ? "Түр хүлээнэ үү…" : children}
    </button>
  );
}
