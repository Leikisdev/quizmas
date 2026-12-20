import { useState } from "react";
import type { TeamId } from "../../shared/types";
import { formatNumber, imageUrl, mascotUrl } from "../format";

export function Mascot({ file, size = 64 }: { file: string | null; size?: number }) {
  if (!file) return <div className="mascot mascot-empty" style={{ width: size, height: size }} />;
  return <img className="mascot" src={mascotUrl(file)} alt="" style={{ width: size, height: size }} />;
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
