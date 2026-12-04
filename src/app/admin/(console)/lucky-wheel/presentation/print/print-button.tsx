"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-11 items-center justify-center border border-line px-5 text-sm text-foreground hover:border-amber print:hidden"
    >
      Tipărește
    </button>
  );
}
