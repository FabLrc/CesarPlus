import {
  calendarMarkup,
  dayMonth,
  HOMEWORK,
  LIVE_LESSON_ID,
  NEWS,
  PEOPLE,
  shortDate,
  STUDENT,
  SUBJECTS,
  SUPPORT_TYPES,
  type Subject,
  weekday,
} from './data';

export interface DemoPage {
  path: string;
  title: string;
  content: string;
}

function homePage(): string {
  const homework = HOMEWORK.map(
    (item) => `<div class="col-4 d-flex text-center">
        <div class="bg-light p-2 w-100 d-flex flex-column justify-content-center rounded-start border-end border-2 border-white">
          <div class="text-uppercase small text-muted lh-1 mb-1">${weekday(item.due)}</div>
          <div class="fw-bold lh-1 text-primary">${dayMonth(item.due)}</div>
        </div>
      </div>
      <div class="col-8 d-flex">
        <div class="bg-light p-2 w-100 d-flex flex-column justify-content-center rounded-end">${item.title}</div>
      </div>`,
  ).join('');

  const news = NEWS.map(
    (item) => `<div class="swiper-slide m-auto">
      <a href="/page-actualit%C3%A9/${item.id}"><img class="rounded h-auto" src="${item.image}" alt="actualité"></a>
    </div>`,
  ).join('');

  return `
    ${calendarMarkup('day', "Aujourd'hui")}
    <div class="card w-100 mb-4 flex-fill"><div class="card-body">
      <h5 class="mb-4">Devoirs à venir</h5>
      <div class="row gy-2 gx-1">${homework}</div>
    </div></div>
    <div class="card w-100"><div class="card-body">
      <h5 class="mb-3">Absences</h5>
      <div class="d-flex justify-content-between"><p>Absences</p><p>3 h</p></div>
      <div class="d-flex justify-content-between"><p>Retards</p><p>1</p></div>
      <a href="/mes-absences" class="d-flex gap-2"><span>12/03/2026</span><span>Retard — E09 Anglais professionnel</span></a>
    </div></div>
    ${PEOPLE.schoolTutor}
    <div class="card w-100"><div class="card-body">
      <h5 class="mb-3">Actualités</h5>
      <div class="swiper">${news}</div>
    </div></div>`;
}

function schedulePage(): string {
  return calendarMarkup('year', 'Emploi du temps');
}

function coursesPage(): string {
  const rows = SUBJECTS.map(
    (subject) => `<tr>
      <td><a href="/mes-cours/${subject.id}">${subject.name}</a></td>
      <td>${subject.teacher}</td>
      <td>${STUDENT.group}</td>
      <td>Non commencé</td>
    </tr>`,
  ).join('');

  return `<div id="myCourseListResults">
    <small>${SUBJECTS.length} résultat(s)</small>
    <table id="courseList" class="table">
      <thead><tr><th>Matière</th><th>Formateurs</th><th>Groupe</th><th>AMA</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>`;
}

function courseDetailPage(subject: Subject): string {
  return `
    <div class="card"><p>
      Groupes planning : ${STUDENT.group}<br>
      Formateurs : <a href="mailto:${subject.teacherEmail}">${subject.teacher}</a>
    </p></div>

    <div id="teacher_documents" data-container-folder="root">
      <div class="d-flex gap-3 justify-content-end">
        <a class="sortable" title="Nom" href="#">Nom</a>
        <a class="sortable" title="Propriétaire" href="#">Propriétaire</a>
        <a class="sortable" title="Ajouté le" href="#">Ajouté le</a>
      </div>
      <div data-folder="folder-supports">
        <div class="accordion-header">
          <span data-folder-name="Supports de cours" class="pepalfile-document-folder">Supports de cours</span>
        </div>
        <div class="pepalfile-document-user">${subject.teacher}</div>
        <div>12/03/26 14:00</div>
        <div data-file="file-1" data-file-name="Cours 1 — profiling.pdf">
          <a href="../../uploads/demo/cours-1.pdf"><span class="pepalfile-document-file">Cours 1 — profiling.pdf</span></a>
          <span class="pepalfile-document-user">${subject.teacher}</span>
          <span>12/03/26 14:05</span>
        </div>
      </div>
      <div data-file="file-2" data-file-name="Sujet du projet.pdf">
        <a href="../../uploads/demo/sujet.pdf"><span class="pepalfile-document-file">Sujet du projet.pdf</span></a>
        <span class="pepalfile-document-user">${subject.teacher}</span>
        <span>10/03/26 09:30</span>
      </div>
    </div>

    <div id="my_course_exercices">
      <turbo-frame id="event-homework-homework-1">
        <div data-exercice-id="homework-1">
          <div class="accordion-header">
            <button class="accordion-button" type="button">
              <span class="h6">Rendu du projet — API de réservation</span>
              <span>Dépôt ouvert</span>
              <span>Propriétaire : ${subject.teacher} Groupes planning : ${STUDENT.group}</span>
            </button>
          </div>
          <div class="card"><div class="card-header">Description</div><div class="card-body">Déposer le dépôt Git et le rapport de performance.</div></div>
          <div class="card"><div class="card-header">Fichiers joints par le formateur</div><div class="card-body">
            <table><tbody>
              <tr><td><a href="../../uploads/demo/sujet.pdf">Sujet du projet.pdf</a></td><td>10/03/26 09:30</td><td>${subject.teacher}</td></tr>
            </tbody></table>
          </div></div>
          <form name="multiple_upload_files" action="/fichiers/upload" method="post" enctype="multipart/form-data">
            <input type="hidden" name="multiple_upload_files[_token]" value="demo-token">
            <input type="file" name="multiple_upload_files[file][]">
            <div class="form-help">Extensions autorisées : pdf, zip - Taille maximale autorisée : 20M</div>
            <button type="submit">Déposer</button>
          </form>
          <div id="files-render-1"><table><tbody>
            <tr>
              <td>mon-rendu.pdf</td>
              <td>${shortDate(Date.now() - 3_600_000)}</td>
              <td><a href="../../uploads/demo/mon-rendu.pdf">mon-rendu.pdf</a></td>
              <td><button type="button" data-file-id="submission-1" data-csrf-token="demo-token">Supprimer</button></td>
            </tr>
          </tbody></table></div>
        </div>
      </turbo-frame>
    </div>

    <div class="card"><div class="card-body">
      <h5 class="card-title">Évaluations</h5>
      <div class="row gap-2">
        <a href="#">Évaluation intermédiaire</a>
        <a href="#">Évaluation finale</a>
      </div>
    </div></div>`;
}

function gradesPage(): string {
  return `<div data-live-name-value="StudentGradeScalesComponent" data-live-url-value="/notes/live" data-live-props-value="{}">
    <section class="row">
      <p class="average">Moyenne générale 14,2/20</p>
      <p class="average">Moyenne du semestre 13,8/20</p>
    </section>
    <div class="mb-3">
      <label for="grade-period">Période</label>
      <select id="grade-period" name="period"><option selected>Semestre 1</option><option>Semestre 2</option></select>
    </div>
    <table class="table">
      <caption>Notes du semestre</caption>
      <thead><tr><th>Matière</th><th>Note</th><th>Coefficient</th></tr></thead>
      <tbody>
        <tr><td>E42 Optimisations performances backend</td><td>15,5/20</td><td>4</td></tr>
        <tr><td>E31 Architecture cloud</td><td>14/20</td><td>3</td></tr>
        <tr><td>E27 Sécurité applicative</td><td>12,5/20</td><td>2</td></tr>
        <tr><td>E18 Gestion de projet agile</td><td>16/20</td><td>2</td></tr>
        <tr><td>E09 Anglais professionnel</td><td>13/20</td><td>1</td></tr>
      </tbody>
    </table>
    <div class="accordion">
      <div class="accordion-item">
        <div class="accordion-header"><button class="accordion-button" type="button" aria-expanded="true">Détail par évaluation</button></div>
        <div class="accordion-collapse collapse show"><div class="accordion-body">
          <p>Les évaluations continues comptent pour 60 % de la note finale.</p>
          <table><thead><tr><th>Évaluation</th><th>Note</th></tr></thead><tbody>
            <tr><td>TP noté — profiling</td><td>16/20</td></tr>
            <tr><td>Examen — architecture</td><td>14/20</td></tr>
          </tbody></table>
        </div></div>
      </div>
    </div>
    <div class="bd-callout">Les notes sont données à titre indicatif ; seule la scolarité fait foi.</div>
  </div>`;
}

function absencesPage(): string {
  return `
    <div class="card bg-primary"><div class="card-body">
      <div><strong>3 h</strong><strong>1 h</strong></div>
      <div><strong>2</strong><strong>0</strong></div>
      <div>Total : 5 h</div>
    </div></div>
    <table id="studentsList" class="table">
      <thead><tr><th></th><th>Date</th><th>Nature</th><th>Durée</th><th>Matière</th><th>Statut</th><th></th></tr></thead>
      <tbody>
        <tr>
          <td><input type="checkbox" data-id="abs-1"></td>
          <td><a href="#">12/03/2026 09:00 – 12:00</a></td>
          <td>Absence</td>
          <td>3 h</td>
          <td>E42 Optimisations performances backend</td>
          <td>Non transmis</td>
          <td><form data-controller="submit-confirm" data-submit-confirm-route-content-value="pepal_core_absences_and_lateness_add_justificative" data-submit-confirm-route-params-value='{"absences":["abs-1"]}' data-submit-confirm-title-value="Ajouter un justificatif"><button type="submit">Justificatif</button></form></td>
        </tr>
        <tr>
          <td><input type="checkbox" data-id="abs-2"></td>
          <td><a href="#">14/03/2026 08:30 – 08:45</a></td>
          <td>Retard</td>
          <td>15 min</td>
          <td>E09 Anglais professionnel</td>
          <td>En attente</td>
          <td></td>
        </tr>
      </tbody>
    </table>
    <div id="anticipated_absences_list"><div class="d-flex flex-column">
      <div>Congés posés : 20/03/26 — E18 Gestion de projet agile</div>
    </div></div>`;
}

function justificationPage(): string {
  return `<div class="swal2-title">Ajouter un justificatif</div>
    <form name="add_justificative" action="/absences-et-retards/mes-absences/ajout-justificatif" method="post" enctype="multipart/form-data">
      <input type="hidden" name="add_justificative[_token]" value="demo-token">
      <input type="file" name="add_justificative[file]" required>
      <div class="form-help">Extensions autorisées : pdf, png<br>Taille maximale autorisée : 5M</div>
      <table data-absence-ids="abs-1"><tbody>
        <tr data-absence-id="abs-1"><td>Absence</td><td>12/03/2026 09:00 – 12:00</td><td>E42 Optimisations performances backend</td></tr>
      </tbody></table>
      <button type="submit">Envoyer le justificatif</button>
    </form>`;
}

function studentPage(): string {
  return `${PEOPLE.student}${PEOPLE.schoolTutor}${PEOPLE.companyTutor}`;
}

function profilePage(): string {
  return `
    <div class="row">
      <div class="col-xl-4">
        <div class="card" id="profilePictureCard"><div class="card-body">
          <h1>${STUDENT.name}</h1>
          <img class="rounded-circle" src="${STUDENT.avatar}" alt="" width="120" height="120">
          <p><i class="bi bi-envelope"></i> <a href="mailto:${STUDENT.email}">${STUDENT.email}</a></p>
          <p><i class="bi bi-phone"></i> ${STUDENT.phone}</p>
        </div></div>
      </div>
    </div>
    <form name="profile" action="/profil" method="post">
      <input type="hidden" name="profile[_token]" value="demo-token">
      <fieldset><legend>Identité</legend>
        <div class="row">
          <div class="col-md-6"><label for="profile_firstName">Prénom</label><input id="profile_firstName" name="profile[firstName]" value="${STUDENT.firstName}"></div>
          <div class="col-md-6"><label for="profile_lastName">Nom</label><input id="profile_lastName" name="profile[lastName]" value="${STUDENT.lastName}"></div>
          <div class="col-md-6"><label for="profile_email">E-mail</label><input type="email" id="profile_email" name="profile[email]" value="${STUDENT.email}"></div>
          <div class="col-md-6"><label for="profile_phone">Téléphone</label><input type="tel" id="profile_phone" name="profile[phone]" value="${STUDENT.phone}"></div>
        </div>
      </fieldset>
      <fieldset><legend>Coordonnées</legend>
        <div class="row">
          <div class="col-md-6"><label for="profile_birthDate">Date de naissance</label><input type="date" id="profile_birthDate" name="profile[birthDate]" value="2000-04-12"></div>
          <div class="col-md-6"><label for="profile_city">Ville</label><input id="profile_city" name="profile[city]" value="Lyon"></div>
          <div class="col-md-12"><label for="profile_address">Adresse</label><textarea id="profile_address" name="profile[address]" rows="2">12 rue des Lilas, 69003 Lyon</textarea></div>
        </div>
      </fieldset>
      <fieldset><legend>Contact d'urgence</legend>
        <div class="row">
          <div class="col-md-6"><label for="profile_emergencyName">Nom</label><input id="profile_emergencyName" name="profile[emergencyName]" value="Alex Moreau"></div>
          <div class="col-md-6"><label for="profile_emergencyPhone">Téléphone</label><input type="tel" id="profile_emergencyPhone" name="profile[emergencyPhone]" value="06 11 22 33 44"></div>
        </div>
      </fieldset>
      <button type="submit">Enregistrer</button>
    </form>`;
}

function preferencesPage(): string {
  return `<form name="user_settings" action="/profil/preferences" method="post">
    <input type="hidden" name="user_settings[_token]" value="demo-token">
    <fieldset><legend>Barre latérale</legend>
      <div class="form-check"><input type="checkbox" id="pref_sidebar" name="user_settings[sidebar]" value="1" checked><label for="pref_sidebar">Afficher la barre latérale</label></div>
      <div class="form-check"><input type="checkbox" id="pref_compact" name="user_settings[compact]" value="1"><label for="pref_compact">Affichage compact</label></div>
    </fieldset>
    <fieldset><legend>Notifications</legend>
      <div class="form-check"><input type="checkbox" id="pref_email" name="user_settings[email]" value="1" checked><label for="pref_email">Recevoir les notifications par e-mail</label></div>
    </fieldset>
    <button type="submit">Enregistrer</button>
  </form>`;
}

function filesPage(): string {
  return `
    <section>
      <h2>Mes documents</h2>
      <div class="card"><div class="card-body">
        <h3>Photo d'identité</h3>
        <form name="pepal_file" action="/fichiers/upload" method="post" enctype="multipart/form-data">
          <input type="file" name="file" data-typology-reference="identity-picture" data-file-user="${STUDENT.userId}">
          <div class="form-help">Extensions autorisées : jpg, png<br>Taille maximale autorisée : 5M</div>
          <button type="submit">Déposer</button>
        </form>
      </div></div>
      <div class="card"><div class="card-body">
        <h3>Justificatif de domicile</h3>
        <form name="pepal_file" action="/fichiers/upload" method="post" enctype="multipart/form-data">
          <input type="file" name="file" data-typology-reference="proof-of-address" data-file-user="${STUDENT.userId}">
          <div class="form-help">Extensions autorisées : pdf, jpg<br>Taille maximale autorisée : 10M</div>
          <button type="submit">Déposer</button>
        </form>
      </div></div>
    </section>
    <section>
      <h2>Documents officiels</h2>
      <div class="card"><div class="card-body">
        <h3>Attestation de scolarité</h3>
        <a href="../../uploads/demo/attestation.pdf">Attestation de scolarité</a>
      </div></div>
    </section>`;
}

function supportListPage(): string {
  const options = SUPPORT_TYPES.map((type) => `<option value="${type.value}">${type.label}</option>`).join('');
  return `<div class="card"><div class="card-body">
    <div class="row gap-2 mb-3">
      <select name="support_request_filter[requestType]"><option value="">Tous les types</option>${options}</select>
      <input name="support_request_filter[searchText]" placeholder="Rechercher une demande…">
    </div>
    <table class="table">
      <thead><tr><th>Objet</th><th>Type</th><th>Statut</th><th>Date</th></tr></thead>
      <tbody>
        <tr data-id="req-1"><td>Accès au laboratoire cloud</td><td>Problème technique</td><td>En cours</td><td>12/03/26 10:15</td></tr>
        <tr data-id="req-2"><td>Attestation de scolarité</td><td>Scolarité</td><td>Résolu</td><td>08/03/26 16:40</td></tr>
        <tr data-id="req-3"><td>Convention d'alternance</td><td>Alternance / stage</td><td>En attente</td><td>02/03/26 09:05</td></tr>
      </tbody>
    </table>
  </div></div>`;
}

function supportNewPage(): string {
  return `<div class="card"><div class="card-body">
    <div class="alert">Décrivez précisément votre demande : plus elle est complète, plus vite elle sera traitée.</div>
    <form name="support_request" action="/demandes-de-support/nouveau" method="post" enctype="multipart/form-data">
      <input type="hidden" name="support_request[_token]" value="demo-token">
      <fieldset><legend>Vos informations</legend>
        <input name="support_request[firstName]" value="${STUDENT.firstName}" disabled>
        <input name="support_request[lastName]" value="${STUDENT.lastName}" disabled>
        <input type="email" name="support_request[email]" value="${STUDENT.email}" disabled>
      </fieldset>
      <label for="support_type">Type de demande</label>
      <select id="support_type" name="support_request[type]">${SUPPORT_TYPES.map((type) => `<option value="${type.value}">${type.label}</option>`).join('')}</select>
      <label for="support_subject">Objet</label>
      <input id="support_subject" name="support_request[subject]" required>
      <label for="support_message">Message</label>
      <textarea id="support_message" name="support_request[message]" rows="6" required></textarea>
      <fieldset><legend>Fichiers</legend>
        <div data-prototype="<input type=&quot;file&quot; name=&quot;support_request[files][__name__]&quot;>" aria-describedby="support_files_help"></div>
        <div id="support_files_help">Formats acceptés : .pdf, .png, .jpg — 5 Mo maximum.</div>
      </fieldset>
      <button type="submit">Envoyer la demande</button>
      <a href="/demandes-de-support">Annuler</a>
    </form>
  </div></div>`;
}

function signaturePage(): string {
  return `<form action="/mes-cours/${LIVE_LESSON_ID}/emargement" method="post">
    <input type="hidden" name="_token" value="demo-token">
    <div class="h6">Vous êtes présent, merci de signer.</div>
    <div class="text-start">
      <p>E42 Optimisations performances backend</p>
      <p>${STUDENT.group} · Campus Rivoli · B204</p>
    </div>
    <canvas data-written-signature-target="canvas" width="640" height="200"></canvas>
    <input type="hidden" name="signature" data-written-signature-target="input">
    <button type="submit">Enregistrer la signature</button>
  </form>`;
}

function newsPage(item: (typeof NEWS)[number]): string {
  return `<div class="card"><div class="card-body">
    <h2>${item.title}</h2>
    ${item.paragraphs.map((paragraph) => `<p>${paragraph}</p>`).join('')}
  </div></div>`;
}

export const PAGES: DemoPage[] = [
  { path: '', title: 'Accueil', content: homePage() },
  { path: 'emploi-du-temps', title: 'Emploi du temps', content: schedulePage() },
  { path: 'mes-cours', title: 'Mes cours', content: coursesPage() },
  ...SUBJECTS.map((subject) => ({
    path: `mes-cours/${subject.id}`,
    title: subject.name,
    content: courseDetailPage(subject),
  })),
  { path: 'mes-notes', title: 'Mes notes', content: gradesPage() },
  { path: 'mes-absences', title: 'Mes absences', content: absencesPage() },
  {
    path: 'absences-et-retards/mes-absences/ajout-justificatif',
    title: 'Ajouter un justificatif',
    content: justificationPage(),
  },
  { path: 'fiche-etudiant', title: 'Fiche étudiant', content: studentPage() },
  { path: 'profil', title: 'Mon profil', content: profilePage() },
  { path: 'profil/preferences', title: 'Mes préférences', content: preferencesPage() },
  { path: 'profil/fichiers', title: 'Mes fichiers', content: filesPage() },
  { path: 'demandes-de-support', title: 'Demandes de support', content: supportListPage() },
  { path: 'demandes-de-support/nouveau', title: 'Nouvelle demande', content: supportNewPage() },
  { path: `mes-cours/${LIVE_LESSON_ID}/emargement`, title: 'Émargement', content: signaturePage() },
  ...NEWS.map((item) => ({
    path: `page-actualité/${item.id}`,
    title: item.title,
    content: newsPage(item),
  })),
];

export const LOGOUT_PAGE = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Déconnecté — César+</title>
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f8fafc;color:#0f172a}main{text-align:center;padding:24px}a{color:#0f766e}</style>
</head><body><main>
  <h1>Vous êtes déconnecté</h1>
  <p>Cette page fait partie de la démonstration : aucune session réelle n'a été fermée.</p>
  <p><a href="../">Revenir à la démo</a></p>
</main></body></html>`;

export function notFoundPage(base: string): string {
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page introuvable — César+</title>
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f8fafc;color:#0f172a}main{text-align:center;padding:24px}a{color:#0f766e}</style>
</head><body><main>
  <h1>Page introuvable</h1>
  <p>Cette page n'existe pas dans la démo.</p>
  <p><a href="${base}">Revenir à la démo</a></p>
</main></body></html>`;
}
