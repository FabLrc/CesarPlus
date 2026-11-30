import { pageTitle, ParseError } from './dom';
import { type BookletPhase, type Person, parseBooklet, parsePersonByTitle } from './people';

export interface StudentData {
  title: string;
  student?: Person;
  schoolTutor?: Person;
  companyTutor?: Person;
  booklet: BookletPhase[];
}

export function parseStudent(doc: Document): StudentData {
  const student = parsePersonByTitle(doc, /^étudiant$/i);
  if (!student) throw new ParseError('Fiche étudiant', 'la carte « Étudiant »');
  return {
    title: pageTitle(doc),
    student,
    schoolTutor: parsePersonByTitle(doc, /^tuteur école$/i),
    companyTutor: parsePersonByTitle(doc, /^maître d.apprentissage$/i),
    booklet: parseBooklet(doc),
  };
}
