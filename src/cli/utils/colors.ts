export const RESET = "\x1b[0m";
export const BOLD = "\x1b[1m";
export const DIM = "\x1b[2m";
export const BLUE = "\x1b[38;5;75m";
export const GREEN = "\x1b[38;5;42m";
export const RED = "\x1b[38;5;203m";
export const YELLOW = "\x1b[38;5;221m";
export const CYAN = "\x1b[38;5;117m";
export const GRAY = "\x1b[38;5;245m";

const colorize = (color: string, value: string): string =>
    `${color}${value}${RESET}`;

export const strong = (value: string): string => `${BOLD}${value}${RESET}`;
export const info = (value: string): string => colorize(BLUE, value);
export const success = (value: string): string => colorize(GREEN, value);
export const failure = (value: string): string => colorize(RED, value);
export const warning = (value: string): string => colorize(YELLOW, value);
export const accent = (value: string): string => colorize(CYAN, value);
export const subtle = (value: string): string => colorize(`${DIM}${GRAY}`, value);
