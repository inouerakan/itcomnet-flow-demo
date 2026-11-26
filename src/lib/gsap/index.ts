"use client";

/**
 * Registrasi plugin GSAP satu kali (AGENTS.md §6.1).
 * Semua komponen mengimpor gsap dan plugin dari modul ini, bukan dari "gsap" langsung.
 */
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, Flip);

export { gsap, useGSAP, ScrollTrigger, SplitText, Flip };
export * from "./tokens";
