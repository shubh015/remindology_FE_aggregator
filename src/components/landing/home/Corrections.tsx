import { InView } from './InView';

const CORRECTIONS = [
  { was: 'Good preparation needs expensive coaching.', now: 'Good preparation should be open to everyone.', why: 'Current affairs are free to read, and you can build study kits without paying.' },
  { was: 'Cover more pages.', now: 'Finish small topics.', why: 'Our GS notes are split into short readings, so you can complete one and move on.' },
  { was: 'Read the newspaper, then study the syllabus.', now: 'Read the news as the syllabus.', why: 'Every story is tagged to the GS paper it belongs to.' },
  { was: 'Memorise the model answer.', now: 'Write your own answer.', why: 'Examiners reward original thinking, so our tools help you practise, not copy.' },
  { was: 'Just trust the notes.', now: 'Know how they were made.', why: 'GS notes are written by AI and say so. They show when they were updated, and you can report a mistake.' },
];

/** The brand's values, marked the way an examiner would mark a paper. */
export function Corrections() {
  return (
    <div className="nb-split">
      <div className="is-sticky">
        <h2 className="nb-h2">What we&apos;d correct about exam prep</h2>
        <p className="nb-lead">Five things students are often told, and what we believe instead.</p>
      </div>
      <div>
        {CORRECTIONS.map((c) => (
          <InView key={c.was} className="nb-correction">
            <p><del>{c.was}</del></p>
            <h3 className="nb-h3">{c.now}</h3>
            <p>{c.why}</p>
          </InView>
        ))}
      </div>
    </div>
  );
}
