"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export function MotionDirector() {
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const root = document.querySelector("main");
    if (!root) return;

    const revealTargets = Array.from(root.querySelectorAll<HTMLElement>(
      "h1:not(.scroll-heading), h2:not(.scroll-heading), h3:not(.scroll-heading), .kicker, p.text-base, p.text-lg",
    )).filter((element) => !element.closest(".scroll-reveal") && !element.closest(".scroll-heading"));

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.setAttribute("data-motion-revealed", "true");
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8%", threshold: 0.12 });

    revealTargets.forEach((element, index) => {
      element.classList.add("motion-auto-reveal");
      element.style.setProperty("--auto-delay", `${Math.min((index % 4) * 55, 165)}ms`);
      element.setAttribute("data-motion-revealed", "false");
      observer.observe(element);
    });

    const photos = Array.from(root.querySelectorAll<HTMLElement>(".photo-authentic")).filter((element) => !element.closest(".scroll-media"));
    let frame = 0;
    const updatePhotos = () => {
      frame = 0;
      const viewport = window.innerHeight || 1;
      photos.forEach((photo) => {
        const rect = photo.getBoundingClientRect();
        const progress = Math.max(0, Math.min(1, (viewport - rect.top) / (viewport + rect.height)));
        photo.classList.add("motion-auto-media");
        photo.style.setProperty("--auto-media-progress", progress.toFixed(3));
      });
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updatePhotos);
    };
    updatePhotos();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pathname]);

  return null;
}
