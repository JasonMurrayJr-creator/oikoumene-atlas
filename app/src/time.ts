export type Span = { from: number; to: number; label: string };

/* With no moment set, everything is on. */
export const isOn = (span: Span, t: number | null) => t === null || (span.from <= t && t <= span.to);
