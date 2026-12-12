import { describe, expect, it } from 'vitest';
import { placeWithSchool } from './normalize';

describe('placeWithSchool', () => {
  it('leaves the place alone when there is no school', () => {
    expect(placeWithSchool('Block A', 'Greenhill Kibuli', null)).toBe('Block A');
    expect(placeWithSchool('Greenhill Kibuli', 'Greenhill Kibuli', undefined)).toBe(
      'Greenhill Kibuli'
    );
  });

  it('ignores a blank school', () => {
    expect(placeWithSchool('Block A', 'Greenhill Kibuli', '   ')).toBe('Block A');
  });

  it('puts the school after the campus when the place is the campus', () => {
    expect(
      placeWithSchool('Greenhill Kibuli', 'Greenhill Kibuli', 'Greenhill Nursery School')
    ).toBe('Greenhill Kibuli · Greenhill Nursery School');
  });

  it('keeps a typed place and adds the campus and the school', () => {
    expect(
      placeWithSchool('Block A', 'Greenhill Kibuli', 'Greenhill Nursery School')
    ).toBe('Block A · Greenhill Kibuli · Greenhill Nursery School');
  });

  it('does not print "Not specified" in front of a school', () => {
    expect(
      placeWithSchool('Not specified', 'Greenhill Buwaate', 'Greenhill Primary School')
    ).toBe('Greenhill Buwaate · Greenhill Primary School');
  });

  it('tells two campuses apart even when their schools share a name', () => {
    const kibuli = placeWithSchool('Greenhill Kibuli', 'Greenhill Kibuli', 'Greenhill Nursery School');
    const buwaate = placeWithSchool('Greenhill Buwaate', 'Greenhill Buwaate', 'Greenhill Nursery School');
    expect(kibuli).not.toBe(buwaate);
  });
});
