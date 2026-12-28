// The quiz. Shared by the website and the API, so both always agree.
// `trait` is what shows up on the final wheel: keep it to 16 characters or fewer.
// Changing the questions after people have answered? Bump DATA_FILE in lib/store.js.
export const QUESTIONS = [
  { id: 'saturday', group: 'Interests', type: 'choice', ask: 'A whole Saturday, zero plans. What are you doing?',
    options: [
      { label: 'Playing a sport', trait: 'Sporty' },
      { label: 'Gaming', trait: 'Gamer' },
      { label: 'Making or building something', trait: 'Maker' },
      { label: 'Hanging out with friends', trait: 'Social' },
    ] },
  { id: 'talk', group: 'Personality', type: 'scale', ask: 'You walk into a room full of new people. How much do you talk?',
    low: 'Not a word', high: 'To everyone', more: 'more talkative than', less: 'quieter than', measure: 'talkative',
    traits: ['Super quiet', 'Soft-spoken', 'Quiet, then loud', 'Chatty', 'Talks to anyone'] },
  { id: 'snack', group: 'Interests', type: 'choice', ask: 'Pick the snack you would never share.',
    options: [
      { label: 'Something salty', trait: 'Team salty' },
      { label: 'Something sweet', trait: 'Sweet tooth' },
      { label: 'Something spicy', trait: 'Spice lover' },
      { label: 'Something sour', trait: 'Sour fan' },
    ] },
  { id: 'power', group: 'What-ifs', type: 'choice', ask: 'You wake up with a superpower. Which one do you want it to be?',
    options: [
      { label: 'Flying', trait: 'Would fly' },
      { label: 'Turning invisible', trait: 'Goes invisible' },
      { label: 'Time travel', trait: 'Time traveller' },
      { label: 'Reading minds', trait: 'Mind reader' },
    ] },
  { id: 'subject', group: 'School', type: 'choice', ask: 'Which subject goes by the fastest?',
    options: [
      { label: 'Maths or science', trait: 'Maths & science' },
      { label: 'English, languages or history', trait: 'Words & history' },
      { label: 'Art, music or drama', trait: 'Arts kid' },
      { label: 'PE', trait: 'PE fan' },
    ] },
  { id: 'plans', group: 'Personality', type: 'scale', ask: 'How much of a planner are you?',
    low: 'I wing it', high: 'I plan it all', more: 'more of a planner than', less: 'more go-with-the-flow than', measure: 'planning',
    traits: ['Wings it', 'Goes with it', 'Half a plan', 'Planner', 'Plans it all'] },
  { id: 'music', group: 'Interests', type: 'choice', ask: 'You get the speaker. What goes on first?',
    options: [
      { label: 'Pop', trait: 'Pop fan' },
      { label: 'Hip-hop or R&B', trait: 'Hip-hop fan' },
      { label: 'Rock or metal', trait: 'Rock fan' },
      { label: 'K-pop, Bollywood, Latin or Afrobeats', trait: 'Global hits' },
    ] },
  { id: 'group', group: 'School', type: 'choice', ask: 'Group project. Who are you?',
    options: [
      { label: 'The one in charge', trait: 'Group leader' },
      { label: 'The one with the ideas', trait: 'Ideas person' },
      { label: 'The one doing the work', trait: 'Gets it done' },
      { label: 'The one making it look good', trait: 'Designer' },
    ] },
  { id: 'coaster', group: 'What-ifs', type: 'scale', ask: 'The tallest roller coaster in the world. Are you getting on?',
    low: 'No chance', high: 'Front row', more: 'braver than', less: 'more careful than', measure: 'brave',
    traits: ['Feet on ground', 'Holds the bags', 'Maybe once', 'Thrill seeker', 'Front row'] },
  { id: 'upset', group: 'Personality', type: 'choice', ask: 'Your friend is having a terrible day. What do you do?',
    options: [
      { label: 'Listen to all of it', trait: 'Good listener' },
      { label: 'Make them laugh', trait: 'Makes you laugh' },
      { label: 'Help fix the problem', trait: 'Problem solver' },
      { label: 'Bring food and sit with them', trait: 'Brings snacks' },
    ] },
  { id: 'homework', group: 'School', type: 'scale', ask: 'Homework is due on Friday. When do you start?',
    low: 'Friday morning', high: 'Right away', more: 'earlier than', less: 'later than', measure: 'early',
    traits: ['Last-minute', 'Night before', 'Gets to it', 'Ahead of time', 'Does it now'] },
  { id: 'zombie', group: 'What-ifs', type: 'choice', ask: 'Zombies are at the school gates. What is your job?',
    options: [
      { label: 'Fight them off', trait: 'Zombie fighter' },
      { label: 'Find the best hiding spot', trait: 'Master hider' },
      { label: 'Build the base', trait: 'Base builder' },
      { label: 'Guard the food', trait: 'Food guard' },
    ] },
];

export const optionCount = (q) => (q.type === 'scale' ? q.traits.length : q.options.length);
export const traitOf = (i, a) => (QUESTIONS[i].type === 'scale' ? QUESTIONS[i].traits[a] : QUESTIONS[i].options[a].trait);
export const answerText = (i, a) => {
  const q = QUESTIONS[i];
  return q.type === 'scale' ? `${a + 1} out of 5` : q.options[a].label;
};
