// The app ships no `@types/node` (it is a browser build), but a few tests read
// a stylesheet as text to guard layout rules that jsdom cannot compute.
declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function existsSync(path: string): boolean;
}
