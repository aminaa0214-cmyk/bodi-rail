"use client";

/** Хуудсыг хэвлэх. Хэвлэх цонхны "Save as PDF"-ээр PDF болгож хадгална. */
export function PrintButton({ label = "Хэвлэх / PDF татах" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-blue px-5 text-[15px] font-semibold text-white hover:bg-blue-dark print:hidden"
    >
      {label}
    </button>
  );
}
