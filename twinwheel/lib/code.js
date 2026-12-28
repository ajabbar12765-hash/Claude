// The class code lives in the CLASS_CODE setting in Vercel, never in this repo.
const tidy = (c) => String(c ?? '').replace(/[\s-]/g, '').toUpperCase();

// No code set up means nobody gets in, rather than everybody.
export const codeIsRight = (given, wanted = process.env.CLASS_CODE) => tidy(wanted) !== '' && tidy(given) === tidy(wanted);
export const WRONG_CODE = 'That class code isn’t right. Check it and try again.';
