"use client";

import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";

type RevealProps = {
  as?: ElementType;
  children: ReactNode;
  className?: string;
  delay?: number;
};

function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      const frame = window.requestAnimationFrame(() => setRevealed(true));
      return () => window.cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setRevealed(true);
      observer.disconnect();
    }, { rootMargin: "0px 0px -8%", threshold: 0.12 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return { ref, revealed };
}

export function ScrollReveal({ as: Tag = "div", children, className = "", delay = 0 }: RevealProps) {
  const { ref, revealed } = useInView<HTMLElement>();
  return (
    <Tag
      ref={ref}
      className={`scroll-reveal ${className}`}
      data-revealed={revealed}
      style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}

export function HeadingReveal({ as: Tag = "h2", lines, className = "", delay = 0 }: { as?: "h1" | "h2" | "h3"; lines: string[]; className?: string; delay?: number }) {
  const { ref, revealed } = useInView<HTMLHeadingElement>();
  let wordIndex = 0;
  return (
    <Tag ref={ref} className={`scroll-heading ${className}`} data-revealed={revealed} style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}>
      {lines.map((line, lineIndex) => (
        <span key={`${line}-${lineIndex}`} className="scroll-heading__line">
          {line.split(" ").map((word) => {
            const index = wordIndex++;
            return <span key={`${word}-${index}`} className="scroll-heading__word" style={{ "--word-index": index } as CSSProperties}>{word}{" "}</span>;
          })}
        </span>
      ))}
    </Tag>
  );
}
