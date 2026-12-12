"use client";

import { motion, useMotionValue, useSpring } from "framer-motion";
import { useRef, type ReactNode } from "react";

import {
  useIsTouchDevice,
  useMountedReducedMotion,
} from "@/components/reactbits/usePrefersReducedMotion";
import { cn } from "@/lib/utils";

interface TiltedCardProps {
  children: ReactNode;
  rotateAmplitude?: number;
  scaleOnHover?: number;
  className?: string;
}

const SPRING_CONFIG = {
  damping: 28,
  stiffness: 180,
  mass: 1.1,
};

export function TiltedCard({
  children,
  rotateAmplitude = 4.5,
  scaleOnHover = 1.012,
  className,
}: TiltedCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useMountedReducedMotion();
  const isTouch = useIsTouchDevice();

  const rotateX = useSpring(useMotionValue(0), SPRING_CONFIG);
  const rotateY = useSpring(useMotionValue(0), SPRING_CONFIG);
  const scale = useSpring(1, SPRING_CONFIG);

  const disabled = reduced || isTouch;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const offsetX = e.clientX - rect.left - rect.width / 2;
    const offsetY = e.clientY - rect.top - rect.height / 2;

    rotateX.set((offsetY / (rect.height / 2)) * -rotateAmplitude);
    rotateY.set((offsetX / (rect.width / 2)) * rotateAmplitude);
  };

  const handleMouseEnter = () => {
    if (disabled) return;
    scale.set(scaleOnHover);
  };

  const handleMouseLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
    scale.set(1);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={cn("[perspective:1000px]", className)}
    >
      <motion.div
        style={
          disabled
            ? undefined
            : {
                rotateX,
                rotateY,
                scale,
                transformStyle: "preserve-3d",
              }
        }
      >
        {children}
      </motion.div>
    </div>
  );
}
