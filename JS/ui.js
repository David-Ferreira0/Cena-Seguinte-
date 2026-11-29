export const el = (tag, props = {}, ...filhos) => {
  const no = document.createElement(tag);

  for (const [chave, valor] of Object.entries(props)) {
    if (chave === 'class') no.className = valor;
    else if (chave === 'text') no.textContent = valor;
    else if (chave.startsWith('on')) no.addEventListener(chave.slice(2), valor);
    else no.setAttribute(chave, valor);
  }

  no.append(...filhos);
  return no;
};

export const textoSinopse = (html) =>
  new DOMParser().parseFromString(html ?? '', 'text/html').body.textContent.trim();

export const metaTexto = (show) =>
  [
    show.premiered?.slice(0, 4),
    show.genres?.slice(0, 2).join(', '),
    show.rating?.average && `Nota ${show.rating.average}`,
  ]
    .filter(Boolean)
    .join(' · ');

export const emissora = (show) => show.network?.name ?? show.webChannel?.name;

export const esqueletos = (quantidade) =>
  Array.from({ length: quantidade }, () =>
    el('li', {}, el('div', { class: 'skeleton', 'aria-hidden': 'true' })),
  );

export const cartao = (show, { favorito, onAbrir, onFav, extra }) => {
  const poster = show.image?.medium
    ? el('img', {
        src: show.image.medium,
        alt: `Pôster de ${show.name}`,
        loading: 'lazy',
        width: 210,
        height: 295,
      })
    : el('span', { class: 'sem-poster', text: 'Sem pôster disponível' });

  const copia = el(
    'span',
    { class: 'card-copy' },
    el('strong', { text: show.name }),
    el('span', { class: 'linha', text: metaTexto(show) || 'Sem informações' }),
  );

  if (extra) copia.append(el('span', { class: 'linha', text: extra }));

  const abrir = el(
    'button',
    {
      type: 'button',
      class: 'card-button',
      'aria-label': `Ver detalhes de ${show.name}`,
      onclick: () => onAbrir(show),
    },
    poster,
    copia,
  );

  const salvar = el(
    'button',
    {
      type: 'button',
      class: 'fav-card',
      'aria-pressed': String(favorito),
      'aria-label': `Salvar ${show.name} na minha lista`,
      onclick: (evento) => onFav(show, evento.currentTarget),
    },
    favorito ? '★' : '☆',
  );

  return el('li', {}, el('article', { class: 'card' }, abrir, salvar));
};
