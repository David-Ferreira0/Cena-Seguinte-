const baseUrl = 'https://api.tvmaze.com';
const cache = new Map();

const buscarJson = async (caminho, params = {}, signal) => {
  const url = new URL(caminho, baseUrl);

  for (const [chave, valor] of Object.entries(params)) {
    url.searchParams.set(chave, valor);
  }

  if (cache.has(url.href)) return cache.get(url.href);

  const resposta = await fetch(url, { signal });

  if (!resposta.ok) {
    throw new Error(`TVmaze retornou HTTP ${resposta.status}`);
  }

  const dados = await resposta.json();
  cache.set(url.href, dados);
  return dados;
};

export const buscarSerie = (titulo, signal) =>
  buscarJson('/search/shows', { q: titulo }, signal);

export const obterSerie = (id, signal) =>
  buscarJson(`/shows/${id}`, { 'embed[]': 'cast' }, signal);

export const obterImagens = (id, signal) =>
  buscarJson(`/shows/${id}/images`, {}, signal);

export const obterEpisodios = (id, signal) =>
  buscarJson(`/shows/${id}/episodes`, {}, signal);

export const obterAgenda = (pais, data, signal) =>
  buscarJson('/schedule', { country: pais, date: data }, signal);
