import { useState, type CSSProperties } from "react";
import type { ChoiceOption, TeamId } from "../../shared/types";
import { formatNumber, imageUrl, mascotUrl } from "../format";

export function Mascot({ file, size = 64 }: { file: string | null; size?: number }) {
  if (!file) return <div className="mascot mascot-empty" style={{ width: size, height: size }} />;
  return <img className="mascot" src={mascotUrl(file)} alt="" style={{ width: size, height: size }} />;
}

const FLYERS = ["background-animation/julefiskeboller.png", "background-animation/juleskrin.png"];
const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Copies of the FLYERS images drifting and spinning across the screen, behind the page's other content. */
export function FlyingBackground({ count = 12 }: { count?: number }) {
  const [items] = useState(() =>
    Array.from({ length: count }, (_, i) => {
      const ltr = Math.random() < 0.5;
      const dur = rand(14, 30);
      return {
        src: FLYERS[i % FLYERS.length],
        style: {
          "--size": `${rand(7, 14)}vw`,
          "--x0": ltr ? "-20vw" : "110vw",
          "--x1": ltr ? "110vw" : "-20vw",
          "--y0": `${rand(-10, 90)}vh`,
          "--y1": `${rand(-10, 90)}vh`,
          "--spin": `${(ltr ? 1 : -1) * rand(180, 900)}deg`,
          animationDuration: `${dur}s`,
          animationDelay: `${-rand(0, dur)}s`, // negative: start mid-flight so the screen is full right away
        } as CSSProperties,
      };
    }),
  );
  return (
    <div className="flyers" aria-hidden>
      {items.map((it, i) => (
        <img key={i} src={imageUrl(it.src)} style={it.style} alt="" />
      ))}
    </div>
  );
}

/** Question image; click to view it full screen. */
export function QuestionImage({ file }: { file: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <img className="question-image" src={imageUrl(file)} alt="" onClick={() => setOpen(true)} />
      {open && (
        <div className="lightbox" onClick={() => setOpen(false)}>
          <img src={imageUrl(file)} alt="" />
        </div>
      )}
    </>
  );
}

/** Team guesses and the true value on a horizontal line. */
export function NumberLine({
  correct,
  guesses,
}: {
  correct: number;
  guesses: { team: TeamId; mascot: string | null; value: number }[];
}) {
  const values = [correct, ...guesses.map((g) => g.value)];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pos = (v: number) => (max === min ? 50 : 5 + ((v - min) / span) * 90);
  return (
    <div className="number-line">
      <div className="number-line-track" />
      {guesses.map((g) => (
        <div key={g.team} className="number-line-mark" style={{ left: `${pos(g.value)}%` }}>
          <Mascot file={g.mascot} size={48} />
          <span>{formatNumber(g.value)}</span>
        </div>
      ))}
      <div className="number-line-mark number-line-correct" style={{ left: `${pos(correct)}%` }}>
        <span className="number-line-star">🎯</span>
        <span>{formatNumber(correct)}</span>
      </div>
    </div>
  );
}

/** Pick-one cards. Teams click to select; the TV shows which card each team picked and, at reveal, the correct one. */
export function ChoiceCards({
  options,
  selected,
  correct,
  marks,
  onPick,
}: {
  options: ChoiceOption[];
  selected?: number;
  correct?: number;
  marks?: { mascot: string | null; option?: number }[];
  onPick?: (i: number) => void;
}) {
  return (
    <div className="choice-cards">
      {options.map((o, i) => {
        const cls = [
          "choice-card",
          selected === i && "selected",
          correct === i && "correct",
          correct !== undefined && correct !== i && "dimmed",
        ];
        return (
          <button type="button" key={i} className={cls.filter(Boolean).join(" ")} disabled={!onPick} onClick={() => onPick?.(i)}>
            {o.image && <img src={imageUrl(o.image)} alt="" />}
            {o.emoji && <span className="choice-emoji">{o.emoji}</span>}
            <span>{o.text}</span>
            <div className="choice-marks">
              {marks?.filter((m) => m.option === i).map((m, j) => <Mascot key={j} file={m.mascot} size={64} />)}
            </div>
          </button>
        );
      })}
    </div>
  );
}
