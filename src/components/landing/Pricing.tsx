import Link from 'next/link';

const FREE = ['AI summaries, notes and MCQs', 'Up to 10 uploads a month', 'Key topics from each upload', 'Daily challenge and streaks', 'Your own study library'];
const PRO = ['Everything in Free', 'Unlimited uploads and AI generations', 'Mains answer evaluation and scorecard', 'Weak-zone tracker and analytics', 'AI 30-day study plan', 'Current affairs digest and mnemonics', 'Priority AI processing'];

export function Pricing() {
  return (
    <div className="nb-plans">
      <div>
        <h3 className="nb-h3">Free</h3>
        <p className="nb-price">₹0</p>
        <ul>{FREE.map((f) => <li key={f}>{f}</li>)}</ul>
        <Link href="/signup" className="nb-btn is-navy">Start free</Link>
      </div>
      <div>
        <h3 className="nb-h3">Pro, coming soon</h3>
        <p className="nb-price">₹149 <span>a month</span></p>
        <ul>{PRO.map((f) => <li key={f}>{f}</li>)}</ul>
      </div>
    </div>
  );
}
