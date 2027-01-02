import { InView } from './InView';

/** Hand-drawn illustration, not data: a chapter read once against one that is revised. */
export function MemoryCurve() {
  return (
    <InView className="nb-curve">
      <div>
        <h2 className="nb-h2">Reading isn&apos;t the hard part. Keeping it is.</h2>
        <p className="nb-lead">
          A chapter you read once fades. A chapter you come back to stays. So everything you save here
          turns into something you can revise: notes, questions and key topics.
        </p>
      </div>
      <svg
        viewBox="0 0 560 330"
        role="img"
        aria-label="Illustration: memory of a chapter read once falls steadily, while memory of a chapter that is revised stays high until the exam"
      >
        <path d="M20 10V290H550" fill="none" stroke="#9AA5C4" strokeWidth="2" />
        <path className="nb-draw" pathLength={1} stroke="#B3261E" strokeWidth="4" d="M22 40C60 170 130 235 250 258C350 274 450 279 540 281" />
        <path className="nb-draw is-second" pathLength={1} stroke="#1B2D72" strokeWidth="5" d="M22 40C40 95 70 125 110 142L116 44C150 85 190 104 236 114L242 42C290 70 340 82 388 88L394 40C440 54 490 60 540 62" />
        <text className="nb-label" x="330" y="250" fill="#B3261E">Read once</text>
        <text className="nb-label is-second" x="408" y="100" fill="#1B2D72">Read and revised</text>
        <text x="20" y="318" fill="#47517A">Today</text>
        <text x="468" y="318" fill="#47517A">Exam day</text>
      </svg>
    </InView>
  );
}
