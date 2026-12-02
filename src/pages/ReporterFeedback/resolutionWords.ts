/** What kind of ticket the requester is deciding about. */
export type TicketKind = 'incident' | 'service';

/**
 * The words of the "close or reopen" question. An incident is about a problem
 * that is fixed or not. A service request is about something the requester
 * asked for, so it asks whether they got it. The two buttons keep their names.
 */
export interface ResolutionWords {
  title: string;
  lead: string;
  closeHint: string;
  reopenHint: string;
  reasonLabel: string;
  reasonPlaceholder: string;
  reasonMissing: string;
}

const INCIDENT: ResolutionWords = {
  title: 'Is the problem fixed?',
  lead: 'Thank you for your feedback. Now tell us what should happen to the ticket.',
  closeHint: 'I am satisfied. The problem is fixed.',
  reopenHint: 'I am not satisfied. It still needs work.',
  reasonLabel: 'Why are you reopening it?',
  reasonPlaceholder: 'Describe what is still not working…',
  reasonMissing: 'Tell us what is still wrong, so the team can fix it.',
};

const SERVICE: ResolutionWords = {
  title: 'Did you get what you asked for?',
  lead: 'Thank you for your feedback. Now tell us what should happen to your request.',
  closeHint: 'Yes, all good. I received what I asked for.',
  reopenHint: 'No, something is wrong. Something is missing or not as I asked.',
  reasonLabel: 'What is missing or wrong?',
  reasonPlaceholder: 'Describe what is missing or not as you asked…',
  reasonMissing: 'Tell us what is missing or wrong, so the team can fix it.',
};

export const resolutionWords = (kind: TicketKind | undefined): ResolutionWords =>
  kind === 'service' ? SERVICE : INCIDENT;
