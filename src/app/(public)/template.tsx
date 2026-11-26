import { MotionGroup } from "@/components/motion/MotionGroup";

/** Transisi halaman lewat template (BUILD_PLAN §2.8). Tidak ada preloader. */
export default function PublicTemplate({ children }: { children: React.ReactNode }) {
  return <MotionGroup pageEnter>{children}</MotionGroup>;
}
