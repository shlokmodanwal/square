"use client";

import { useEffect, useRef } from "react";

import { useMountedReducedMotion } from "@/components/reactbits/usePrefersReducedMotion";
import { cn } from "@/lib/utils";

interface SquaresProps {
  direction?: "right" | "left" | "up" | "down" | "diagonal";
  speed?: number;
  borderColor?: string;
  squareSize?: number;
  hoverFillColor?: string;
  className?: string;
}

export function Squares({
  direction = "diagonal",
  speed = 0.22,
  borderColor = "rgba(23, 23, 23, 0.06)",
  squareSize = 56,
  hoverFillColor = "rgba(198, 241, 53, 0.16)",
  className,
}: SquaresProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useMountedReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    const gridOffset = { x: 0, y: 0 };
    let hoveredSquare: { x: number; y: number } | null = null;
    let cssWidth = 0;
    let cssHeight = 0;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssWidth = canvas.offsetWidth;
      cssHeight = canvas.offsetHeight;
      canvas.width = Math.floor(cssWidth * dpr);
      canvas.height = Math.floor(cssHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawGrid = () => {
      if (cssWidth <= 0 || cssHeight <= 0) return;
      ctx.clearRect(0, 0, cssWidth, cssHeight);

      const startX = Math.floor(gridOffset.x / squareSize) * squareSize;
      const startY = Math.floor(gridOffset.y / squareSize) * squareSize;

      ctx.lineWidth = 1;
      for (let x = startX; x < cssWidth + squareSize; x += squareSize) {
        for (let y = startY; y < cssHeight + squareSize; y += squareSize) {
          const drawX = x - (gridOffset.x % squareSize);
          const drawY = y - (gridOffset.y % squareSize);

          if (
            hoveredSquare &&
            Math.floor((x - startX) / squareSize) === hoveredSquare.x &&
            Math.floor((y - startY) / squareSize) === hoveredSquare.y
          ) {
            ctx.fillStyle = hoverFillColor;
            ctx.fillRect(drawX, drawY, squareSize, squareSize);
          }

          ctx.strokeStyle = borderColor;
          ctx.strokeRect(drawX, drawY, squareSize, squareSize);
        }
      }
    };

    const updateAnimation = () => {
      if (!reduced && speed > 0) {
        switch (direction) {
          case "right":
            gridOffset.x = (gridOffset.x - speed + squareSize) % squareSize;
            break;
          case "left":
            gridOffset.x = (gridOffset.x + speed + squareSize) % squareSize;
            break;
          case "up":
            gridOffset.y = (gridOffset.y + speed + squareSize) % squareSize;
            break;
          case "down":
            gridOffset.y = (gridOffset.y - speed + squareSize) % squareSize;
            break;
          case "diagonal":
            gridOffset.x = (gridOffset.x - speed + squareSize) % squareSize;
            gridOffset.y = (gridOffset.y - speed + squareSize) % squareSize;
            break;
        }
      }
      drawGrid();
      if (!reduced) {
        animId = window.requestAnimationFrame(updateAnimation);
      }
    };

    const handleMouseMove = (event: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mouseX = event.clientX - rect.left;
      const mouseY = event.clientY - rect.top;
      if (mouseX < 0 || mouseY < 0 || mouseX > rect.width || mouseY > rect.height) {
        hoveredSquare = null;
        if (reduced) drawGrid();
        return;
      }

      const startX = Math.floor(gridOffset.x / squareSize) * squareSize;
      const startY = Math.floor(gridOffset.y / squareSize) * squareSize;
      hoveredSquare = {
        x: Math.floor((mouseX + gridOffset.x - startX) / squareSize),
        y: Math.floor((mouseY + gridOffset.y - startY) / squareSize),
      };
      if (reduced) drawGrid();
    };

    const handleMouseLeave = () => {
      hoveredSquare = null;
      if (reduced) drawGrid();
    };

    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(canvas);
    resizeCanvas();

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    canvas.addEventListener("mouseleave", handleMouseLeave);

    if (reduced) {
      drawGrid();
    } else {
      animId = window.requestAnimationFrame(updateAnimation);
    }

    return () => {
      window.cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      window.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [direction, speed, borderColor, hoverFillColor, squareSize, reduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("block h-full w-full pointer-events-none", className)}
    />
  );
}
