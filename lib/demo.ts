// Demo clock: the seeded day is in the past, so "late" is derived against a
// fixed in-day time instead of the real clock. Declared in the README.
// Lives in a plain module so both server (page) and client (TodayView) code
// import the actual string — importing it from a "use client" module would
// hand the server a client-reference proxy instead of the value.
export const DEMO_NOW = "10:12";
