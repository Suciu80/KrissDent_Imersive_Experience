"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";

export type ArcadeOutcome = "win" | "miss" | null;

type ToothArcadeSceneProps = {
  toothLabel: string;
  mouthLabel: string;
  locked: boolean;
  pending: boolean;
  selected: number | null;
  outcome: ArcadeOutcome;
  onPick: (index: number) => void;
  calibrate?: boolean;
};

type ToothRect = {
  x: number;
  y: number;
  w: number;
  h: number;
  rotate: number;
  arch: "upper" | "lower";
};

/**
 * Calibrated % hotspots on gura.webp smile center:
 * #1–#5 upper arcade, #6–#9 lower arcade (viewer L→R).
 */
const DEFAULT_TEETH: readonly ToothRect[] = [
  { x: 24.5, y: 43.8, w: 6.4, h: 12.2, rotate: -3, arch: "upper" },
  { x: 32.6, y: 44.4, w: 8.6, h: 13.6, rotate: -2, arch: "upper" },
  { x: 43.2, y: 44.8, w: 11.4, h: 14.8, rotate: -1, arch: "upper" },
  { x: 56.6, y: 44.8, w: 11.4, h: 14.8, rotate: 1, arch: "upper" },
  { x: 67.2, y: 44.4, w: 8.6, h: 13.6, rotate: 2, arch: "upper" },
  { x: 38.4, y: 57.6, w: 6.4, h: 10.8, rotate: 1, arch: "lower" },
  { x: 46.2, y: 57.8, w: 6.6, h: 10.8, rotate: 0, arch: "lower" },
  { x: 54.0, y: 57.8, w: 6.6, h: 10.8, rotate: 0, arch: "lower" },
  { x: 61.8, y: 57.6, w: 6.4, h: 10.8, rotate: -1, arch: "lower" },
];

const SPARKS = Array.from({ length: 14 }, (_, index) => {
  const angle = (index / 14) * Math.PI * 2;
  const dist = 42 + (index % 4) * 16;
  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    delay: index * 35,
  };
});

type DragSession = {
  index: number;
  mode: "move" | "resize";
  pointerId: number;
  startClientX: number;
  startClientY: number;
  origin: ToothRect;
  moved: boolean;
};

/**
 * Photoreal 2.5D studio mouth: gura.webp + percentage-calibrated crown hotspots.
 * Optional `?calibrate=1` mode: drag / resize zones and copy JSON.
 */
export function ToothArcadeScene({
  toothLabel,
  mouthLabel,
  locked,
  pending,
  selected,
  outcome,
  onPick,
  calibrate = false,
}: ToothArcadeSceneProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragSession | null>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [sheen, setSheen] = useState({ x: 50, y: 40 });
  const [hovered, setHovered] = useState<number | null>(null);
  const [teeth, setTeeth] = useState<ToothRect[]>(() => DEFAULT_TEETH.map((tooth) => ({ ...tooth })));
  const [copied, setCopied] = useState(false);
  const reduceMotionRef = useRef(false);

  const activeTeeth = calibrate ? teeth : DEFAULT_TEETH;

  useEffect(() => {
    reduceMotionRef.current =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useEffect(() => {
    if (!calibrate) return;

    function onPointerMove(event: PointerEvent) {
      const drag = dragRef.current;
      const stage = stageRef.current;
      if (!drag || !stage || event.pointerId !== drag.pointerId) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const dx = ((event.clientX - drag.startClientX) / rect.width) * 100;
      const dy = ((event.clientY - drag.startClientY) / rect.height) * 100;
      if (Math.hypot(dx, dy) > 0.15) drag.moved = true;

      setTeeth((current) =>
        current.map((tooth, index) => {
          if (index !== drag.index) return tooth;
          if (drag.mode === "move") {
            return {
              ...tooth,
              x: round1(clamp(drag.origin.x + dx, tooth.w / 2, 100 - tooth.w / 2)),
              y: round1(clamp(drag.origin.y + dy, tooth.h / 2, 100 - tooth.h / 2)),
            };
          }
          const left = drag.origin.x - drag.origin.w / 2;
          const top = drag.origin.y - drag.origin.h / 2;
          const pointerX = ((event.clientX - rect.left) / rect.width) * 100;
          const pointerY = ((event.clientY - rect.top) / rect.height) * 100;
          const nextW = round1(clamp(pointerX - left, 2, 40));
          const nextH = round1(clamp(pointerY - top, 2, 40));
          return {
            ...tooth,
            w: nextW,
            h: nextH,
            x: round1(clamp(left + nextW / 2, nextW / 2, 100 - nextW / 2)),
            y: round1(clamp(top + nextH / 2, nextH / 2, 100 - nextH / 2)),
          };
        }),
      );
    }

    function onPointerUp(event: PointerEvent) {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      dragRef.current = null;
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [calibrate]);

  function onPointerMoveStage(event: ReactPointerEvent<HTMLDivElement>) {
    if (calibrate) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    setSheen({ x: px * 100, y: py * 100 });
    if (reduceMotionRef.current) {
      setTilt({ x: 0, y: 0 });
      return;
    }
    setTilt({
      x: Math.max(-8, Math.min(8, (py - 0.5) * -14)),
      y: Math.max(-10, Math.min(10, (px - 0.5) * 16)),
    });
  }

  function onPointerLeaveStage() {
    if (calibrate) return;
    setTilt({ x: 0, y: 0 });
    setSheen({ x: 50, y: 40 });
    setHovered(null);
  }

  function beginDrag(index: number, mode: "move" | "resize", event: ReactPointerEvent) {
    if (!calibrate) return;
    event.preventDefault();
    event.stopPropagation();
    const tooth = teeth[index];
    if (!tooth) return;
    dragRef.current = {
      index,
      mode,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      origin: { ...tooth },
      moved: false,
    };
  }

  async function copyCoordinates() {
    const payload = teeth.map(({ x, y, w, h, rotate, arch }) => ({ x, y, w, h, rotate, arch }));
    const text = `${JSON.stringify(payload, null, 2)}\n`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="kd-arcade-shell">
      <div
        ref={stageRef}
        className={`kd-arcade-stage ${calibrate ? "kd-arcade-stage-calibrate" : ""}`}
        style={
          {
            "--tilt-x": calibrate ? "0deg" : `${tilt.x}deg`,
            "--tilt-y": calibrate ? "0deg" : `${tilt.y}deg`,
            "--sheen-x": `${sheen.x}%`,
            "--sheen-y": `${sheen.y}%`,
          } as CSSProperties
        }
        onPointerMove={onPointerMoveStage}
        onPointerLeave={onPointerLeaveStage}
      >
        <div className="kd-arcade-tilt" role="group" aria-label={mouthLabel}>
          {/* eslint-disable-next-line @next/next/no-img-element -- static art asset, no optimization pipeline needed */}
          <img
            src="/images/gura.webp"
            alt=""
            width={1024}
            height={1024}
            draggable={false}
            className="kd-arcade-photo"
            aria-hidden="true"
          />
          {!calibrate ? <div className="kd-arcade-sheen" aria-hidden="true" /> : null}

          <div className="kd-arcade-hitmap">
            {activeTeeth.map((tooth, index) => {
              const isHot = !calibrate && hovered === index && !locked;
              const isSelected = !calibrate && selected === index;
              const isWin = isSelected && outcome === "win";
              const isMiss = isSelected && outcome === "miss";
              const dimmed = !calibrate && outcome !== null && !isSelected;
              const label = `${toothLabel} #${index + 1}`;

              return (
                <button
                  key={index}
                  type="button"
                  aria-label={label}
                  aria-disabled={!calibrate && locked}
                  aria-pressed={isSelected}
                  disabled={!calibrate && locked}
                  className={[
                    "kd-tooth-hit",
                    tooth.arch === "upper" ? "kd-tooth-hit-upper" : "kd-tooth-hit-lower",
                    calibrate ? "kd-tooth-hit-calibrate" : "",
                    isHot ? "kd-tooth-hit-hot" : "",
                    isWin ? "kd-tooth-hit-win" : "",
                    isMiss ? "kd-tooth-hit-miss" : "",
                    !calibrate && pending && !isSelected ? "kd-tooth-pulse" : "",
                    dimmed ? "kd-tooth-hit-dim" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  style={
                    {
                      left: `${tooth.x}%`,
                      top: `${tooth.y}%`,
                      width: `${tooth.w}%`,
                      height: `${tooth.h}%`,
                      transform: `translate(-50%, -50%) rotate(${tooth.rotate}deg)`,
                    } as CSSProperties
                  }
                  onPointerEnter={(event) => {
                    // Sticky :hover on iOS/Android sticks after tap — only highlight on fine pointers.
                    if (calibrate || locked) return;
                    if (event.pointerType !== "mouse") return;
                    setHovered(index);
                  }}
                  onPointerLeave={() => {
                    if (!calibrate) setHovered((current) => (current === index ? null : current));
                  }}
                  onPointerDown={(event) => {
                    if (calibrate) {
                      beginDrag(index, "move", event);
                      return;
                    }
                    if (locked) return;
                    if (event.button !== 0) return;
                    // Instant pick on touch (and mouse) — skip the delayed synthetic click on iOS Safari.
                    event.currentTarget.dataset.kdPicked = "1";
                    onPick(index);
                  }}
                  onClick={(event) => {
                    if (calibrate) {
                      if (dragRef.current?.moved) event.preventDefault();
                      return;
                    }
                    if (event.currentTarget.dataset.kdPicked === "1") {
                      delete event.currentTarget.dataset.kdPicked;
                      return;
                    }
                    // Keyboard activation (Enter/Space) still arrives as click without pointerdown pick.
                    if (!locked) onPick(index);
                  }}
                >
                  {calibrate ? <span className="kd-tooth-calibrate-label">#{index + 1}</span> : null}

                  {calibrate ? (
                    <span
                      className="kd-tooth-resize"
                      aria-hidden="true"
                      onPointerDown={(event) => beginDrag(index, "resize", event)}
                    />
                  ) : null}

                  {!calibrate && isHot ? (
                    <span className="kd-fairy-spark" aria-hidden="true">
                      <span className="kd-fairy-star kd-fairy-star-a" />
                      <span className="kd-fairy-star kd-fairy-star-b" />
                    </span>
                  ) : null}

                  {!calibrate && isWin ? (
                    <span className="kd-win-burst" aria-hidden="true">
                      {SPARKS.map((spark, sparkIndex) => (
                        <span
                          key={sparkIndex}
                          className="kd-spark-dot"
                          style={
                            {
                              "--dx": `${spark.x}px`,
                              "--dy": `${spark.y}px`,
                              animationDelay: `${spark.delay}ms`,
                            } as CSSProperties
                          }
                        />
                      ))}
                      {Array.from({ length: 10 }, (_, rayIndex) => (
                        <span
                          key={rayIndex}
                          className="kd-ray-line"
                          style={
                            {
                              "--ray-rot": `${(rayIndex / 10) * 360}deg`,
                              animationDelay: `${rayIndex * 40}ms`,
                            } as CSSProperties
                          }
                        />
                      ))}
                    </span>
                  ) : null}

                  {!calibrate && isMiss ? <span className="kd-miss-mark" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>

          {!calibrate && hovered !== null && !locked ? (
            <div
              className="kd-arcade-badge"
              style={
                {
                  left: `${activeTeeth[hovered]!.x}%`,
                  top: `${activeTeeth[hovered]!.y - activeTeeth[hovered]!.h / 2 - 2.2}%`,
                } as CSSProperties
              }
            >
              {toothLabel} #{hovered + 1}
            </div>
          ) : null}
        </div>
      </div>

      {calibrate ? (
        <div className="kd-calibrate-bar">
          <button type="button" className="kd-calibrate-copy" onClick={() => void copyCoordinates()}>
            {copied ? "Copiat!" : "Copiază coordonatele JSON"}
          </button>
          <p className="kd-calibrate-hint">Trage o zonă ca să o muți. Colțul din dreapta-jos redimensionează.</p>
        </div>
      ) : null}
    </div>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
