import type { Faq } from './departments';

export interface InfoContent {
  id: 'incident' | 'service';
  title: string;
  intro: string;
  points: string[];
  examples: string;
}

export const INFO_CONTENT: Record<'incident' | 'service', InfoContent> = {
  incident: {
    id: 'incident',
    title: 'What is an incident?',
    intro:
      'An incident is anything that has gone wrong and needs to be fixed or investigated — a fault, a hazard, or a safety or welfare concern.',
    points: [
      'Something is broken, unsafe or not working as it should.',
      'It usually needs a quick response, so it is logged and tracked.',
      'You get a ticket number as soon as you submit it.',
      'Examples: a projector that will not switch on, a water leak, a bullying concern, a bus that did not arrive.',
    ],
    examples:
      'If it needs to be put right, it is an incident. Report it so the right department can respond.',
  },
  service: {
    id: 'service',
    title: 'What is a service request?',
    intro:
      'A service request is a planned ask — you want something done, arranged or supplied and there is no urgent fault to fix.',
    points: [
      'Nothing is broken; you are requesting something you need.',
      'These are scheduled, so please give as much notice as you can.',
      'You still get a ticket number and can track progress.',
      'Examples: extra chairs for assembly, a new ID badge, a design for a poster, borrow a device for a lesson.',
    ],
    examples:
      'If you are asking for something rather than reporting a fault, it is a service request.',
  },
};

export const POPULAR_FAQS: Faq[] = [
  {
    q: 'How do I report an incident?',
    a: 'Open Report Incident, choose the department the issue belongs to, pick the closest subcategory, describe what happened and submit. You will get a ticket number straight away.',
  },
  {
    q: 'How to request a service?',
    a: 'Open Request Service, choose the department, pick the service you need, add the details and submit. Requests are scheduled by the department.',
  },
  {
    q: 'What are the security procedures?',
    a: 'All visitors sign in at the gate and wear a visitor badge. Staff carry their ID badge at all times and report anything unusual immediately.',
  },
  {
    q: 'How can I check my ticket status?',
    a: 'Enter your ticket number in the Track Ticket box on the home page, or open Requests to see everything you have submitted, with live statuses.',
  },
];
