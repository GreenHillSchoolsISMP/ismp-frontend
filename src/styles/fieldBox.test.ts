import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * jsdom has no style engine, so the focus contract is checked against the
 * stylesheets themselves, the way the stat grid and the navigation are.
 */
function read(file: string): string {
  const self = decodeURIComponent(import.meta.url.replace(/^file:\/\//, ''));
  const dir = self.slice(0, self.lastIndexOf('/')).replace(/^\/(?=[A-Za-z]:)/, '');
  return readFileSync(`${dir}/${file}`, 'utf8').replace(/\r\n/g, '\n');
}

/** The declarations of one rule, so an assertion cannot match a neighbour. */
function rule(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  expect(start, `${selector} must exist`).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf('}', start) + 1);
}

/** Every wrapper that draws a box around an input plus an icon or a button. */
const FIELD_BOXES: Array<[tsx: string, wrapper: string]> = [
  ['../pages/Home/Home.tsx', 'track-input-group'],
  ['../pages/Admindashboard/Admindashboard.tsx', 'admin-search-box'],
  ['../pages/AuditLog/AuditLog.tsx', 'audit-search'],
  ['../pages/EscalatedToMe/ReassignControl.tsx', 'etm-search'],
  ['../pages/Faqs/Faqs.tsx', 'faqs-search'],
  ['../pages/IncidentCategories/IncidentCategories.tsx', 'categories-search'],
  ['../pages/ResourceRegister/ResourceRegister.tsx', 'rr-search'],
  ['../pages/TeamWorkload/TeamWorkload.tsx', 'tw-search'],
  ['../pages/Requests/RequestDetail.tsx', 'detail-composer'],
  ['../pages/DemoLogin/DemoLogin.tsx', 'demo-login__field'],
  ['../components/ReportForm/ReportFormStaff.tsx', 'input-wrapper'],
  ['../components/ReportForm/parts/SelectField.tsx', 'select-field'],
  ['../components/ReportForm/parts/DateTimeAmPm.tsx', 'input-wrapper'],
];

describe('field-box', () => {
  const css = read('fieldBox.css');

  it('gives the control inside the box no frame and no ring of its own', () => {
    const inner = rule(css, '.field-box :is(input, select, textarea)');
    expect(inner).toContain('border: 0');
    expect(inner).toContain('outline: 0');
    expect(inner).toContain('box-shadow: none');
    // The browser's own ring: `outline: 0` removes it, the colour makes sure
    // a later `outline-color` cannot bring it back.
    expect(inner).toContain('outline-color: transparent');
  });

  it('keeps the control bare while it is focused', () => {
    const focused = rule(
      css,
      '.field-box :is(input, select, textarea):focus,\n.field-box :is(input, select, textarea):focus-visible'
    );
    expect(focused).toContain('outline: 0');
    expect(focused).toContain('box-shadow: none');
    expect(focused).not.toContain('box-shadow: var(--ring)');
  });

  it('draws one 2px ring on the wrapper with :focus-within', () => {
    const wrapper = rule(css, '.field-box:focus-within');
    expect(wrapper).toContain('box-shadow: 0 0 0 2px var(--field-ring)');
  });

  it('uses a ring that can be seen in both themes', () => {
    expect(rule(css, '.field-box')).toContain('--field-ring: var(--brand)');
    expect(rule(css, "html[data-theme='dark'] .field-box")).toContain('--field-ring: #8fb0ff');
  });

  it('is on every wrapper, next to the class that draws the box', () => {
    for (const [file, wrapper] of FIELD_BOXES) {
      const source = read(file).replace(/\s+/g, ' ');
      // Either one className string, or a class list such as SelectField's.
      const pair = new RegExp(`"${wrapper}" ?,? ?"field-box"|"field-box" ?,? ?"${wrapper}"`);
      const single = new RegExp(`className="[^"]*\\b${wrapper}\\b[^"]*field-box`);
      expect(
        pair.test(source) || single.test(source),
        `${wrapper} in ${file} must carry field-box`
      ).toBe(true);
    }
  });

  it('leaves plain fields their keyboard ring', () => {
    // A field with no wrapper keeps the global ring, so keyboard focus is
    // still visible: an outline-free field would fail accessibility.
    expect(rule(read('../index.css'), ':focus-visible')).toContain('box-shadow: var(--ring)');
  });
});
