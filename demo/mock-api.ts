import { withBase } from '@/app/base';

/** Réponse synthétique avec une URL lisible par `new URL(response.url)`, comme une vraie réponse. */
function mockResponse(body: BodyInit | null, init: ResponseInit, url: string): Response {
  const response = new Response(body, init);
  Object.defineProperty(response, 'url', { value: new URL(url, location.href).href });
  return response;
}

/**
 * Les POST de César n'existent pas sur GitHub Pages. On répond localement, avec les contrats
 * attendus par chaque appelant (JSON de dépôt, HTML de support, archive de téléchargement).
 */
export function installDemoFetch(): void {
  const nativeFetch = window.fetch.bind(window);

  window.fetch = (input, init) => {
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    if (method === 'GET') return nativeFetch(input, init);

    const url = new URL(input instanceof Request ? input.url : String(input), location.href);
    const path = url.pathname;

    if (path.endsWith('/demandes-de-support/nouveau')) {
      return Promise.resolve(
        mockResponse(
          '<div class="alert-success">Votre demande de support a bien été envoyée.</div>',
          { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } },
          withBase('/demandes-de-support'),
        ),
      );
    }

    if (path.endsWith('/emargement')) {
      return Promise.resolve(
        mockResponse('', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } }, url.href),
      );
    }

    if (path.endsWith('/download')) {
      return Promise.resolve(
        mockResponse(
          new Blob(['Archive de démonstration César+'], { type: 'application/zip' }),
          { status: 200, headers: { 'content-type': 'application/zip' } },
          url.href,
        ),
      );
    }

    const message = 'Action simulée dans la démo.';
    return Promise.resolve(
      mockResponse(
        JSON.stringify({ message, success: { message } }),
        { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } },
        url.href,
      ),
    );
  };
}
