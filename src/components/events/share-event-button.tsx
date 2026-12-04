"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ShareEventButton({ title, text }: { title: string; text: string }) {
  const [message, setMessage] = useState<string | null>(null);

  async function shareEvent() {
    setMessage(null);
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url: window.location.href });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage("Event link copied.");
    } catch {
      setMessage("Copy the event link from your browser address bar.");
    }
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button type="button" variant="secondary" onClick={shareEvent}>
        Share event
      </Button>
      {message ? <span role="status" className="text-xs text-muted">{message}</span> : null}
    </div>
  );
}
