import { afterEach, describe, expect, it } from 'vitest';
import { hasUnsavedInput } from './unsavedInput';

/**
 * Fields are written the way React builds them: the value at mount lives in the
 * markup, and a later edit only changes the live value.
 */
function page(markup: string): void {
  document.body.innerHTML = markup;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('hasUnsavedInput', () => {
  it('is quiet while nothing has been typed', () => {
    page(
      '<form><input type="text" value="Ada"><textarea>Note</textarea>' +
        '<input type="checkbox"><select><option selected>A</option><option>B</option></select>' +
        '</form>'
    );

    expect(hasUnsavedInput()).toBe(false);
  });

  it('reports a text field the user typed into', () => {
    page('<form><input type="text" value="Ada"></form>');
    const field = document.querySelector('input') as HTMLInputElement;

    field.value = 'Ada Lovelace';

    expect(hasUnsavedInput()).toBe(true);
  });

  it('reports typed text in a textarea', () => {
    page('<form><textarea></textarea></form>');
    const field = document.querySelector('textarea') as HTMLTextAreaElement;

    field.value = 'Half a description';

    expect(hasUnsavedInput()).toBe(true);
  });

  it('reports a ticked box and a different choice in a list', () => {
    page('<form><input type="checkbox"></form>');
    (document.querySelector('input') as HTMLInputElement).checked = true;
    expect(hasUnsavedInput()).toBe(true);

    page('<form><select><option selected>A</option><option>B</option></select></form>');
    (document.querySelector('select') as HTMLSelectElement).selectedIndex = 1;
    expect(hasUnsavedInput()).toBe(true);
  });

  it('leaves a select that marks no default choice alone', () => {
    // What React writes: the choice is a value, not a `selected` attribute, so
    // the markup never says which option the page started on.
    page('<form><select><option>A</option><option>B</option></select></form>');
    (document.querySelector('select') as HTMLSelectElement).selectedIndex = 1;

    expect(hasUnsavedInput()).toBe(false);
  });

  it('ignores fields the user cannot type into', () => {    page(
      '<form>' +
        '<input type="hidden" value="token">' +
        '<input type="submit">' +
        '<input type="text" value="locked" disabled>' +
        '<input type="text" value="read" readonly>' +
        '</form>'
    );
    (document.querySelector('input[value="locked"]') as HTMLInputElement).value = 'edited';
    (document.querySelector('input[value="read"]') as HTMLInputElement).value = 'edited';

    expect(hasUnsavedInput()).toBe(false);
  });
});
