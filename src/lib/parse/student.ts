import { pageTitle } from './dom';
import { type BookletPhase, type Person, parseBooklet, parsePersonByTitle } from './people';

export interface StudentData {
  title: string;
  student?: Person;
  schoolTutor?: Person;
  companyTutor?: Person;
  booklet: BookletPhase[];
}

export function parseStudent(doc: Document): StudentData {
  return {
    title: pageTitle(doc),
    student: parsePersonByTitle(doc, /^étudiant$/i),
    schoolTutor: parsePersonByTitle(doc, /^tuteur école$/i),
    companyTutor: parsePersonByTitle(doc, /^maître d.apprentissage$/i),
    booklet: parseBooklet(doc),
  };
}
