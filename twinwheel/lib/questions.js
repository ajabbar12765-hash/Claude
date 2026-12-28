// The quiz. Shared by the website and the API, so both always agree.
// `trait` is what shows up on the final wheel: keep it to 16 characters or fewer.
// `measures` + `score` feed the personality overview. Each trait is measured twice:
// once on a 1-to-5 scale and once with a real-life situation (score 0 = low, 1 = high).
// Changing the questions after people have answered? Bump DATA_FILE in lib/store.js.
export const QUESTIONS = [
  { id: 'saturday', group: 'Interests', type: 'choice', ask: 'A whole Saturday, zero plans. What are you doing?',
    options: [
      { label: 'Playing a sport', trait: 'Sporty' },
      { label: 'Gaming', trait: 'Gamer' },
      { label: 'Making or building something', trait: 'Maker' },
      { label: 'Hanging out with friends', trait: 'Social' },
    ] },
  { id: 'talk', group: 'With people', type: 'scale', measures: 'outgoing', ask: 'You walk into a room full of new people. How much do you talk?',
    low: 'Not a word', high: 'To everyone', more: 'more talkative than', less: 'quieter than',
    traits: ['Super quiet', 'Soft-spoken', 'Quiet, then loud', 'Chatty', 'Talks to anyone'] },
  { id: 'menu', group: 'Your style', type: 'choice', measures: 'adventurous', ask: 'You’re at a restaurant in a new country. What do you order?',
    options: [
      { label: 'The strangest thing on the menu', trait: 'Tries anything', score: 1 },
      { label: 'Something I always get', trait: 'Sticks to faves', score: 0 },
      { label: 'Something a little bit new', trait: 'Small steps', score: 0.35 },
      { label: 'Whatever the waiter picks', trait: 'Trusts the chef', score: 0.7 },
    ] },
  { id: 'power', group: 'Interests', type: 'choice', ask: 'You wake up with a superpower. Which one do you want it to be?',
    options: [
      { label: 'Flying', trait: 'Would fly' },
      { label: 'Turning invisible', trait: 'Goes invisible' },
      { label: 'Time travel', trait: 'Time traveller' },
      { label: 'Reading minds', trait: 'Mind reader' },
    ] },
  { id: 'subject', group: 'Interests', type: 'choice', ask: 'Which subject goes by the fastest?',
    options: [
      { label: 'Maths or science', trait: 'Maths & science' },
      { label: 'English, languages or history', trait: 'Words & history' },
      { label: 'Art, music or drama', trait: 'Arts kid' },
      { label: 'PE', trait: 'PE fan' },
    ] },
  { id: 'plans', group: 'Your style', type: 'scale', measures: 'organised', ask: 'You’re going out with friends this weekend. How much do you plan it?',
    low: 'I wing it', high: 'Every detail', more: 'more of a planner than', less: 'more go-with-the-flow than',
    traits: ['Wings it', 'Goes with it', 'Half a plan', 'Planner', 'Plans it all'] },
  { id: 'music', group: 'Interests', type: 'choice', ask: 'You get the speaker. What goes on first?',
    options: [
      { label: 'Pop', trait: 'Pop fan' },
      { label: 'Hip-hop or R&B', trait: 'Hip-hop fan' },
      { label: 'Rock or metal', trait: 'Rock fan' },
      { label: 'K-pop, Bollywood, Latin or Afrobeats', trait: 'Global hits' },
    ] },
  { id: 'party', group: 'With people', type: 'choice', measures: 'outgoing', ask: 'Big birthday party, and you only know one person. What do you do?',
    options: [
      { label: 'Stay with the person I know', trait: 'Loyal sidekick', score: 0.3 },
      { label: 'Join a group and start chatting', trait: 'Joins right in', score: 0.75 },
      { label: 'Find a quiet spot', trait: 'Quiet corner', score: 0 },
      { label: 'Get everyone dancing', trait: 'Party starter', score: 1 },
    ] },
  { id: 'coaster', group: 'Your style', type: 'scale', measures: 'adventurous', ask: 'The tallest roller coaster in the world. Are you getting on?',
    low: 'No chance', high: 'Front row', more: 'braver than', less: 'more careful than',
    traits: ['Feet on ground', 'Holds the bags', 'Maybe once', 'Thrill seeker', 'Front row'] },
  { id: 'lunch', group: 'With people', type: 'choice', measures: 'caring', ask: 'Someone new is eating lunch alone. What do you honestly do?',
    options: [
      { label: 'Say hi as I walk past', trait: 'Friendly hello', score: 0.65 },
      { label: 'Ask them to sit with us', trait: 'Includes people', score: 1 },
      { label: 'Want to help, but feel too shy', trait: 'Shy but kind', score: 0.5 },
      { label: 'Probably don’t notice', trait: 'In own world', score: 0 },
    ] },
  { id: 'kind', group: 'With people', type: 'scale', measures: 'caring', ask: 'Your friend needs to talk, but you’re busy with something fun. Do you stop?',
    low: 'Maybe later', high: 'Right away', more: 'quicker to help than', less: 'less likely to stop than',
    traits: ['Does own thing', 'Helps later', 'Helps if needed', 'Good friend', 'Always there'] },
  { id: 'homework', group: 'Your style', type: 'choice', measures: 'organised', ask: 'Homework is due on Friday. When do you really start?',
    options: [
      { label: 'A little bit each day', trait: 'Bit by bit', score: 0.8 },
      { label: 'The night before', trait: 'Night before', score: 0.25 },
      { label: 'The day I get it', trait: 'Starts early', score: 1 },
      { label: 'Friday morning', trait: 'Last-minute', score: 0 },
    ] },
];

export const optionCount = (q) => (q.type === 'scale' ? q.traits.length : q.options.length);
export const traitOf = (i, a) => (QUESTIONS[i].type === 'scale' ? QUESTIONS[i].traits[a] : QUESTIONS[i].options[a].trait);
export const answerText = (i, a) => {
  const q = QUESTIONS[i];
  return q.type === 'scale' ? `${a + 1} out of 5` : q.options[a].label;
};
