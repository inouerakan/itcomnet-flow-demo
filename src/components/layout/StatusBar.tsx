"use client";

import { useSyncExternalStore } from "react";
import { ui } from "@/content/navigation";

const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: ui.timeZone,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Placeholder server sama panjangnya dengan "HH:MM" agar tidak ada pergeseran layout. */
const SERVER_PLACEHOLDER = "--:--";

function subscribe(onChange: () => void): () => void {
  const id = window.setInterval(onChange, 1000);
  return () => window.clearInterval(id);
}

function getSnapshot(): string {
  return formatter.format(new Date());
}

function getServerSnapshot(): string {
  return SERVER_PLACEHOLDER;
}

/** "BANDUNG · 09:52 WIB" — jam Asia/Jakarta, dirender di klien. */
export function StatusBar({ city }: { city: string }) {
  const time = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <p className="label-mono text-charcoal tabular-nums">
      <span>{city}</span>
      <span aria-hidden="true"> · </span>
      <span className="sr-only">, local time </span>
      <time
        className="inline-block w-[5ch] text-center"
        dateTime={time === SERVER_PLACEHOLDER ? undefined : time}
        suppressHydrationWarning
      >
        {time}
      </time>{" "}
      <span>{ui.timeZoneLabel}</span>
    </p>
  );
}
