// Midnight on 1 January 2027 in Karachi (UTC+5, no daylight saving).
export const MIDNIGHT = Date.parse(process.env.MIDNIGHT_OVERRIDE ?? '2027-01-01T00:00:00+05:00');
// Predictions stay sealed, even from the inbox, until this moment.
export const PREDICTIONS_OPEN = Date.parse(process.env.PREDICTIONS_OVERRIDE ?? '2027-07-01T00:00:00+05:00');
