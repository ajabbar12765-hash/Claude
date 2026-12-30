// The grades and classes students can pick from. A class name starts with its grade, like 7K.
export const GRADES = ['7', '8', '9'];
const LETTERS = ['K', 'G', 'S', 'L', 'T', 'W', 'R', 'M'];
export const classesFor = (grade) => LETTERS.map((l) => grade + l);
export const CLASSES = GRADES.flatMap(classesFor);
export const gradeOf = (room) => String(room ?? '').match(/^\d+/)?.[0] ?? '';
