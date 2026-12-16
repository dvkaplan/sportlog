// Text from outside sources (Wikipedia bios, TheSportsDB descriptions) often carries long dashes.
// SportLog shows plain punctuation instead.
export const tidy = (text: string | null | undefined) => (text ?? "").replace(/\s*\u2014\s*/g, ", ");
