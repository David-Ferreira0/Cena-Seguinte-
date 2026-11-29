import { buscarSerie, obterSerie, obterImagens, obterEpisodios, obterAgenda } from './api.js';
import { el, textoSinopse, metaTexto, emissora, cartao, esqueletos } from './ui.js';
import { sinopsesDestaques, traduzirSinopse } from './sinopses.js';

const $ = (seletor) => document.querySelector(seletor);

const refs = {
  form: $('#busca'),
  input: $('#titulo'),
  status: $('#status'),
  lista: $('#resultados'),
  filtros: $('#filtros'),
  ordem: $('#ordem'),
  genero: $('#genero'),
  verLista: $('#verLista'),
  contagem: $('#contagem'),
  hero: $('.hero'),
  copia: $('.hero-copy'),
  img: $('.hero > img'),
  fundo: $('.fundo img'),
  titulo: $('#destaque'),
  meta: $('#metaDestaque'),
  sinopse: $('#sinopse'),
  cta: $('.cta'),
  fav: $('#favDestaque'),
  pausa: $('#pausa'),
  det: $('#detalhes'),
  detTitulo: $('#detTitulo'),
  detStatus: $('#detStatus'),
  detInfo: $('#detInfo'),
  elenco: $('#elenco'),
  temporada: $('#temporada'),
  episodios: $('#episodios'),
  agenda: $('#agenda'),
  agendaLista: $('#agendaLista'),
};

const previaHtml = refs.lista.innerHTML;
const quantidadePrevia = refs.lista.children.length;
const reduzMovimento = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Favoritos (localStorage) ---------- */

const chaveFav = 'planoserie:favoritos';

const lerFavoritos = () => {
  try {
    return JSON.parse(localStorage.getItem(chaveFav)) ?? [];
  } catch {
    return [];
  }
};

let favoritos = lerFavoritos();

const ehFavorito = (id) => favoritos.some((s) => s.id === id);

const resumir = (s) => ({
  id: s.id, name: s.name, url: s.url, image: s.image, premiered: s.premiered,
  genres: s.genres, rating: s.rating, status: s.status, summary: s.summary,
  network: s.network, webChannel: s.webChannel, language: s.language,
});

let atual;

const atualizarFavDestaque = () => {
  const salvo = atual && ehFavorito(atual.id);
  refs.fav.setAttribute('aria-pressed', String(Boolean(salvo)));
  refs.fav.textContent = salvo ? '✓ Na minha lista' : '+ Minha lista';
};

const alternarFavorito = (show) => {
  favoritos = ehFavorito(show.id)
    ? favoritos.filter((s) => s.id !== show.id)
    : [...favoritos, resumir(show)];

  try {
    localStorage.setItem(chaveFav, JSON.stringify(favoritos));
  } catch {
    // Armazenamento indisponível: a lista vale só nesta sessão.
  }

  refs.contagem.textContent = favoritos.length;
  atualizarFavDestaque();
};

const aoFavoritar = (show, botao) => {
  alternarFavorito(show);
  const salvo = ehFavorito(show.id);
  botao.setAttribute('aria-pressed', String(salvo));
  botao.textContent = salvo ? '★' : '☆';
  if (modoLista) renderizar();
};

/* ---------- Lista, filtros e ordenação ---------- */

let resultados = [];
let modoLista = false;

const fonte = () => (modoLista ? favoritos : resultados);

const plural = (n) => `${n} ${n === 1 ? 'série' : 'séries'}`;

const montarGeneros = () => {
  const anterior = refs.genero.value;
  const generos = [...new Set(fonte().flatMap((s) => s.genres ?? []))].sort();

  refs.genero.replaceChildren(
    el('option', { value: '', text: 'Todos os gêneros' }),
    ...generos.map((g) => el('option', { value: g, text: g })),
  );
  refs.genero.value = generos.includes(anterior) ? anterior : '';
};

const renderizar = () => {
  let itens = [...fonte()];

  if (refs.genero.value) {
    itens = itens.filter((s) => s.genres?.includes(refs.genero.value));
  }

  if (refs.ordem.value === 'nota') {
    itens.sort((a, b) => (b.rating?.average ?? 0) - (a.rating?.average ?? 0));
  } else if (refs.ordem.value === 'ano') {
    itens.sort((a, b) => (b.premiered ?? '').localeCompare(a.premiered ?? ''));
  }

  refs.lista.replaceChildren(
    ...itens.map((s) =>
      cartao(s, {
        favorito: ehFavorito(s.id),
        onAbrir: (show) => abrirSerie(show, true),
        onFav: aoFavoritar,
      }),
    ),
  );

  if (itens.length) {
    refs.status.textContent = modoLista ? `Minha lista: ${plural(itens.length)}` : `Séries encontradas: ${itens.length}`;
  } else {
    refs.status.textContent = modoLista
      ? 'Sua lista está vazia. Use ☆ em qualquer série para salvá-la.'
      : 'Nenhuma série encontrada. Tente outro nome.';
  }
};

const restaurarPrevia = () => {
  refs.lista.innerHTML = previaHtml;
  refs.filtros.hidden = true;
  refs.status.textContent = `${plural(quantidadePrevia)} na prévia.`;
};

const marcarLista = (ativa) => {
  modoLista = ativa;
  refs.verLista.setAttribute('aria-pressed', String(ativa));
};

const alternarLista = () => {
  marcarLista(!modoLista);

  if (modoLista) {
    buscaReq?.abort();
    refs.filtros.hidden = false;
    montarGeneros();
    renderizar();
  } else if (resultados.length) {
    montarGeneros();
    renderizar();
  } else {
    restaurarPrevia();
  }
};

/* ---------- Busca (debounce + link compartilhável) ---------- */

let buscaReq;
let temporizadorBusca;

const atualizarUrl = (titulo) => {
  const url = new URL(location.href);
  if (titulo) url.searchParams.set('q', titulo);
  else url.searchParams.delete('q');
  history.replaceState(null, '', url);
};

const buscar = async (texto) => {
  buscaReq?.abort();
  marcarLista(false);

  const titulo = texto.trim();
  atualizarUrl(titulo);

  if (!titulo) {
    resultados = [];
    restaurarPrevia();
    return;
  }

  const requisicao = new AbortController();
  buscaReq = requisicao;

  refs.status.textContent = 'Buscando séries…';
  refs.lista.replaceChildren(...esqueletos(6));

  try {
    const achados = await buscarSerie(titulo, requisicao.signal);
    if (buscaReq !== requisicao) return;

    resultados = achados.map((r) => r.show);
    refs.filtros.hidden = false;
    montarGeneros();
    renderizar();
  } catch (erro) {
    if (erro.name === 'AbortError' || buscaReq !== requisicao) return;

    console.error(erro);
    refs.lista.replaceChildren();
    refs.status.replaceChildren(
      'Não foi possível buscar as séries. ',
      el('button', { type: 'button', class: 'link', text: 'Tentar de novo', onclick: () => buscar(titulo) }),
    );
  }
};

refs.form.addEventListener('submit', (evento) => {
  evento.preventDefault();
  clearTimeout(temporizadorBusca);

  if (!refs.input.value.trim()) {
    buscar('');
    refs.status.textContent = 'Digite o nome de uma série.';
    return;
  }

  buscar(refs.input.value);
});

refs.input.addEventListener('input', () => {
  clearTimeout(temporizadorBusca);
  temporizadorBusca = setTimeout(() => buscar(refs.input.value), 300);
});

refs.ordem.addEventListener('change', renderizar);
refs.genero.addEventListener('change', renderizar);
refs.verLista.addEventListener('click', alternarLista);

/* ---------- Detalhes: elenco e episódios ---------- */

let detReq;

const carregarDetalhes = async (show) => {
  detReq?.abort();
  const requisicao = new AbortController();
  detReq = requisicao;

  refs.det.hidden = false;
  refs.detTitulo.textContent = `Detalhes de ${show.name}`;
  refs.detStatus.textContent = 'Carregando detalhes…';
  refs.detInfo.replaceChildren();
  refs.elenco.replaceChildren();
  refs.episodios.replaceChildren();
  refs.temporada.replaceChildren();

  try {
    const [completo, episodios] = await Promise.all([
      obterSerie(show.id, requisicao.signal),
      obterEpisodios(show.id, requisicao.signal),
    ]);
    if (detReq !== requisicao) return;

    const temporadas = new Map();
    for (const ep of episodios) {
      if (!temporadas.has(ep.season)) temporadas.set(ep.season, []);
      temporadas.get(ep.season).push(ep);
    }

    const dados = [
      ['Status', completo.status],
      ['Emissora', emissora(completo)],
      ['Idioma', completo.language],
      ['Nota', completo.rating?.average],
      ['Temporadas', temporadas.size],
    ].filter(([, valor]) => valor);

    refs.detStatus.textContent = '';
    refs.detInfo.replaceChildren(
      ...dados.flatMap(([chave, valor]) => [el('dt', { text: chave }), el('dd', { text: String(valor) })]),
    );

    const elenco = completo._embedded?.cast?.slice(0, 8) ?? [];
    refs.elenco.replaceChildren(
      ...(elenco.length
        ? elenco.map(({ person, character }) => el('li', { text: `${person.name} como ${character.name}` }))
        : [el('li', { text: 'Elenco indisponível.' })]),
    );

    refs.temporada.hidden = temporadas.size === 0;
    refs.temporada.replaceChildren(
      ...[...temporadas.keys()].map((n) => el('option', { value: n, text: `Temporada ${n}` })),
    );

    const mostrarEpisodios = () => {
      const itens = temporadas.get(Number(refs.temporada.value)) ?? [];
      refs.episodios.replaceChildren(
        ...(itens.length
          ? itens.map((ep) => {
              const data = ep.airdate ? ` (${new Date(`${ep.airdate}T12:00`).toLocaleDateString('pt-BR')})` : '';
              return el('li', { text: `${ep.number ?? 'Especial'}. ${ep.name}${data}` });
            })
          : [el('li', { text: 'Episódios indisponíveis.' })]),
      );
    };

    refs.temporada.onchange = mostrarEpisodios;
    mostrarEpisodios();
  } catch (erro) {
    if (erro.name === 'AbortError') return;
    console.error(erro);
    refs.detStatus.textContent = 'Não foi possível carregar os detalhes.';
  }
};

/* ---------- Destaque ---------- */

let imagemReq;

// Só o clique do usuário move o foco e rola a página; o rodízio nunca faz isso.
const abrirSerie = async (show, interativo = false) => {
  imagemReq?.abort();
  const requisicao = new AbortController();
  imagemReq = requisicao;
  atual = show;

  refs.titulo.textContent = show.name;
  refs.meta.textContent = metaTexto(show);
  const sinopseLocal = sinopsesDestaques.get(show.id);
  const sinopseOriginal = sinopseLocal ? '' : textoSinopse(show.summary);
  refs.sinopse.textContent = sinopseLocal || sinopseOriginal || 'Sinopse indisponível.';
  refs.sinopse.lang = sinopseOriginal ? 'en' : 'pt-BR';
  refs.cta.href = show.url;
  atualizarFavDestaque();

  const poster = show.image?.original;
  refs.img.hidden = !poster;
  if (poster) {
    refs.img.src = poster;
    refs.fundo.src = poster;
  }

  if (interativo) {
    pausadoUsuario = true;
    atualizarPausa();
    agendar();
    refs.hero.scrollIntoView({ block: 'start', behavior: reduzMovimento.matches ? 'auto' : 'smooth' });
    refs.titulo.focus({ preventScroll: true });
    carregarDetalhes(show);

    if (sinopseOriginal) {
      traduzirSinopse(sinopseOriginal).then((traducao) => {
        if (traducao && imagemReq === requisicao) {
          refs.sinopse.textContent = traducao;
          refs.sinopse.lang = 'pt';
        }
      }).catch((erro) => console.warn('Tradução da sinopse indisponível.', erro));
    }
  }

  try {
    const imagens = await obterImagens(show.id, requisicao.signal);
    const fundo = imagens.find((i) => i.type === 'background')?.resolutions?.original?.url;

    if (fundo && imagemReq === requisicao) {
      refs.img.src = fundo;
      refs.fundo.src = fundo;
      refs.img.hidden = false;
    }
  } catch (erro) {
    if (erro.name !== 'AbortError') console.warn('Imagem de fundo indisponível.', erro);
  }
};



const destaques = [17861, 169, 73,15299, 431]; // IDs de séries em destaque 
let indice = 0;
let temporizador;
// Quem pede menos movimento começa pausado, mas pode retomar pelo botão.
let pausadoUsuario = reduzMovimento.matches;
let pausadoTemporario = false;

const deveRodar = () => !pausadoUsuario && !pausadoTemporario && !document.hidden;

const mostrarProximoDestaque = async () => {
  const id = destaques[indice];
  indice = (indice + 1) % destaques.length;

  try {
    await abrirSerie(await obterSerie(id), false);
  } catch (erro) {
    console.error('Não foi possível carregar a série em destaque.', erro);
  }
};

function agendar() {
  clearTimeout(temporizador);
  if (!deveRodar()) return;

  temporizador = setTimeout(async () => {
    await mostrarProximoDestaque();
    agendar();
  }, 10000);
}

function atualizarPausa() {
  refs.pausa.textContent = pausadoUsuario ? 'Retomar destaques' : 'Pausar destaques';
}

const pausarTemporariamente = (valor) => {
  pausadoTemporario = valor;
  agendar();
};

refs.pausa.addEventListener('click', () => {
  pausadoUsuario = !pausadoUsuario;
  atualizarPausa();
  agendar();
});
refs.fav.addEventListener('click', () => atual && alternarFavorito(atual));

// Pausa ao passar o mouse só sobre o texto (o hero ocupa quase a tela toda)
// e só com mouse de verdade; toque no celular não trava o rodízio.
refs.copia.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && pausarTemporariamente(true));
refs.copia.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && pausarTemporariamente(false));

// Foco só pausa quando é foco de teclado.
refs.hero.addEventListener('focusin', (e) => e.target.matches(':focus-visible') && pausarTemporariamente(true));
refs.hero.addEventListener('focusout', () => pausarTemporariamente(false));

document.addEventListener('visibilitychange', agendar);
reduzMovimento.addEventListener('change', () => {
  pausadoUsuario = reduzMovimento.matches;
  atualizarPausa();
  agendar();
});

/* ---------- Agenda de hoje (Brasil) ---------- */

const carregarAgenda = async () => {
  try {
    const hoje = new Date().toLocaleDateString('sv-SE');
    const episodios = await obterAgenda('BR', hoje);
    const vistos = new Map();

    for (const ep of episodios) {
      if (ep.show && !vistos.has(ep.show.id)) vistos.set(ep.show.id, ep);
    }

    const itens = [...vistos.values()].slice(0, 6);
    if (!itens.length) return;

    refs.agendaLista.replaceChildren(
      ...itens.map((ep) =>
        cartao(ep.show, {
          favorito: ehFavorito(ep.show.id),
          onAbrir: (show) => abrirSerie(show, true),
          onFav: aoFavoritar,
          extra: [ep.airtime, `T${ep.season}E${ep.number ?? '?'}`].filter(Boolean).join(' · '),
        }),
      ),
    );
    refs.agenda.hidden = false;
  } catch (erro) {
    console.warn('Agenda indisponível.', erro);
  }
};

/* ---------- Início ---------- */

refs.contagem.textContent = favoritos.length;
atualizarPausa();

const buscaInicial = new URLSearchParams(location.search).get('q');
if (buscaInicial) {
  refs.input.value = buscaInicial;
  buscar(buscaInicial);
}

mostrarProximoDestaque();
agendar();
carregarAgenda();
