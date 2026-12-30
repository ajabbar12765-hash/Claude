# Twinwheel

A quiz for your grade: 12 questions, then a slow reveal of the grade's answers, your uniqueness score, your twin, and a wheel of all your traits. If someone joins who matches you better, your twin changes.

## How it decides

- **Twin**: whoever gave the most identical answers. Ties go to whoever is closest on the 1-to-5 questions. A newcomer replaces your twin only by having *more* answers in common.
- **Uniqueness**: on an average question, the percentage of the other people who picked something different from you.

- **Personality**: four traits (Outgoing, Caring, Organised, Adventurous), each the average of two questions. The class and grade scores are the mean of everyone's.

- **Grades**: set in `lib/classes.js`. Twins, averages and uniqueness stay inside one grade.
- **Just as close**: people tied with your twin are listed with their name, class and shared answers only.
- **Contacts**: optional. An email or phone number is shown to anyone who gets that person as their twin, and nobody else (`lib/contact.js`).

## Run it on your computer

```
npm install
npm run build
npm start        # http://localhost:4173, grade code TEST, answers saved in data.json
npm test
```

## Grade code

Set `GRADE_CODE` in Vercel under Settings, Environment Variables, then redeploy. Capitals, spaces and dashes don't matter. With no code set, nobody can join.

## Classes

The list is in `lib/classes.js`. Every fact shows your class next to the grade, and you get a second twin from your own class.

## Where things are

- `lib/questions.js`: the questions, answers and trait names. If you change them after people have answered, also change `DATA_FILE` in `lib/store.js` to start fresh.
- `lib/match.js`: twin and uniqueness maths
- `lib/store.js`: saves answers in one private Vercel Blob file, `grade7-v2.json`. To reset the quiz or remove someone, delete or edit that file in Vercel under Storage.
- `src/scenes/`: the Remotion animations

Only a first name, one initial, the class and the answers are stored. Each person sees nobody's answers but their twins', and can delete their own.
