import { DecorativeCurves } from './components/DecorativeCurves';
import '../../styles/brand.css';
import './PublicReport.css';

/**
 * Public incident reporting entry point. It owns its own full-screen shell so
 * it can render outside the staff layout and never scrolls the document.
 */
export default function PublicReport() {
  return (
    <div className="gh-brand pr-app">
      <main className="pr-main">
        <DecorativeCurves />
        <div className="pr-stage" />
      </main>
    </div>
  );
}
