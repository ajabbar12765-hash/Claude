// The grade code lives in the GRADE_CODE setting in Vercel, never in this repo.
const tidy = (c) => String(c ?? '').replace(/[\s-]/g, '').toUpperCase();

// No code set up means nobody gets in, rather than everybody.
export const codeIsRight = (given, wanted = process.env.GRADE_CODE) => tidy(wanted) !== '' && tidy(given) === tidy(wanted);
export const WRONG_CODE = 'That grade code isn’t right. Check it and try again.';
