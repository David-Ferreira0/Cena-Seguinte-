export const sinopsesDestaques = new Map([
  [17861, 'O desaparecimento de crianças em uma pequena cidade alemã revela segredos de quatro famílias e um mistério que atravessa gerações.'],
  [169, 'Após receber um diagnóstico de câncer, o professor de química Walter White se une a um ex-aluno para fabricar metanfetamina e tentar garantir o futuro financeiro da família.'],
  [73, 'O policial Rick Grimes desperta de um coma em um mundo tomado por mortos-vivos e parte em busca da família. Junto de outros sobreviventes, ele enfrenta os perigos de uma sociedade em colapso.'],
  [15299, 'Em um mundo onde super-heróis são celebridades e abusam de seu poder, um grupo de vigilantes decide expor os crimes que eles e a empresa por trás deles escondem.'],
  [431, 'Seis amigos em Nova York dividem as alegrias e as confusões da vida adulta, entre romances, empregos e encontros no café Central Perk.'],
]);

const opcoes = { sourceLanguage: 'en', targetLanguage: 'pt' };
const traducoes = new Map();
let tradutor;

export const traduzirSinopse = async (texto) => {
  if (traducoes.has(texto)) return traducoes.get(texto);
  const api = globalThis.Translator;
  if (!api) return;

  if (!tradutor) {
    const disponibilidade = await api.availability(opcoes);
    if (disponibilidade === 'unavailable') return;
    if (disponibilidade !== 'available' && !navigator.userActivation?.isActive) return;

    tradutor ??= api.create(opcoes).catch((erro) => {
      tradutor = undefined;
      throw erro;
    });
  }

  const sessao = await tradutor;
  const traducao = (await sessao.translate(texto)).trim();
  if (traducao) traducoes.set(texto, traducao);
  return traducao;
};
