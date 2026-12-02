// Leitura e gravação dos favoritos no localStorage deste navegador.
import type { Pokemon } from './types';

const CHAVE_FAVORITOS = 'meu-pokecatalogo:favoritos';

export interface LeituraFavoritos {
  favoritos: Pokemon[];
  aviso: string | null;
}

// Confere se um item salvo tem o formato do modelo Pokemon.
function ehPokemonValido(valor: unknown): valor is Pokemon {
  if (typeof valor !== 'object' || valor === null) {
    return false;
  }
  const item = valor as Record<string, unknown>;
  return (
    typeof item.id === 'number' &&
    Number.isInteger(item.id) &&
    item.id > 0 &&
    typeof item.nome === 'string' &&
    (typeof item.imagem === 'string' || item.imagem === null) &&
    Array.isArray(item.tipos) &&
    item.tipos.every((tipo) => typeof tipo === 'string')
  );
}

// Lê os favoritos salvos. Nunca lança erro: devolve lista vazia e um aviso.
export function carregarFavoritos(): LeituraFavoritos {
  let texto: string | null;
  try {
    texto = localStorage.getItem(CHAVE_FAVORITOS);
  } catch {
    return {
      favoritos: [],
      aviso: 'Não foi possível acessar o armazenamento deste navegador. Os favoritos não serão salvos.',
    };
  }

  if (texto === null) {
    return { favoritos: [], aviso: null };
  }

  let dados: unknown;
  try {
    dados = JSON.parse(texto);
  } catch {
    return { favoritos: [], aviso: 'Os favoritos salvos estavam corrompidos e foram descartados.' };
  }

  if (!Array.isArray(dados)) {
    return { favoritos: [], aviso: 'Os favoritos salvos estavam em um formato inválido e foram descartados.' };
  }

  const itens: unknown[] = dados;
  const favoritos: Pokemon[] = [];
  const idsVistos = new Set<number>();

  for (const item of itens) {
    if (ehPokemonValido(item) && !idsVistos.has(item.id)) {
      idsVistos.add(item.id);
      favoritos.push({ id: item.id, nome: item.nome, imagem: item.imagem, tipos: [...item.tipos] });
    }
  }

  const aviso =
    favoritos.length < itens.length ? 'Alguns favoritos salvos estavam inválidos e foram ignorados.' : null;

  return { favoritos, aviso };
}

// Grava a lista inteira. Devolve false se o navegador recusar a gravação.
export function salvarFavoritos(favoritos: Pokemon[]): boolean {
  try {
    localStorage.setItem(CHAVE_FAVORITOS, JSON.stringify(favoritos));
    return true;
  } catch {
    return false;
  }
}
