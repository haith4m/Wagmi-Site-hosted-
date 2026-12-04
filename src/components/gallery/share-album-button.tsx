"use client";

import { useState } from "react";

export function ShareAlbumButton() {
  const [message, setMessage] = useState("");

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: document.title, url });
        setMessage("Shared");
      } else {
        await navigator.clipboard.writeText(url);
        setMessage("Link copied");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setMessage("Could not share this link.");
    }
  }

  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={() => void share()} className="inline-flex min-h-11 items-center rounded-full border border-foreground/20 px-5 text-sm font-semibold transition hover:border-accent hover:text-accent">
        Share album
      </button>
      <span aria-live="polite" className="text-xs text-muted">{message}</span>
    </div>
  );
}
