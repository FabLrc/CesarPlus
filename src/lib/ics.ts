import type { Homework, Lesson } from './parse/schedule';

function stamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function escape(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (c) => `\\${c}`);
}

/** RFC 5545 §3.1 : lignes repliées à 75 octets. */
function fold(line: string): string {
  const bytes = new TextEncoder();
  const out: string[] = [];
  let chunk = '';
  for (const char of line) {
    if (bytes.encode(chunk + char).length > (out.length ? 74 : 75)) {
      out.push(chunk);
      chunk = '';
    }
    chunk += char;
  }
  out.push(chunk);
  return out.join('\r\n ');
}

export function buildCalendar(lessons: Lesson[], homework: Homework[]): string {
  const now = stamp(Date.now());
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//César+//Emploi du temps//FR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:César – Emploi du temps'];
  for (const lesson of lessons) {
    const details = [
      lesson.teachers.length ? `Formateur : ${lesson.teachers.join(', ')}` : '',
      lesson.groups.length ? `Groupe : ${lesson.groups.join(', ')}` : '',
      lesson.teamsUrl ? `Teams : ${lesson.teamsUrl}` : '',
      lesson.description ?? '',
    ].filter(Boolean);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${lesson.id}@cesar.emineo-education.fr`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(lesson.start)}`,
      `DTEND:${stamp(lesson.end)}`,
      `SUMMARY:${escape(lesson.cancelled ? `[Annulé] ${lesson.subjectName}` : lesson.subjectName)}`,
      ...(lesson.rooms.length ? [`LOCATION:${escape(lesson.rooms.join(', '))}`] : []),
      ...(details.length ? [`DESCRIPTION:${escape(details.join('\n'))}`] : []),
      ...(lesson.cancelled ? ['STATUS:CANCELLED'] : []),
      'END:VEVENT',
    );
  }
  for (const item of homework) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${item.id}@cesar.emineo-education.fr`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(item.due)}`,
      `DTEND:${stamp(item.due)}`,
      `SUMMARY:${escape(`Devoir : ${item.title}`)}`,
      ...(item.description ? [`DESCRIPTION:${escape(item.description)}`] : []),
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

export function downloadCalendar(lessons: Lesson[], homework: Homework[]) {
  const blob = new Blob([buildCalendar(lessons, homework)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'cesar-emploi-du-temps.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
