// Comunicação com a PokéAPI e conversão das respostas para o modelo Pokemon.
import type { PaginaPokemons, Pokemon } from './types';

const URL_BASE = 'https://pokeapi.co/api/v2';

export class PokemonNaoEncontradoError extends Error {
  constructor(termo: string) {
    super(`Pokémon "${termo}" não encontrado.`);
    this.name = 'PokemonNaoEncontradoError';
  }
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

// A tipagem não valida os dados recebidos, então cada campo é conferido aqui.
function converterPokemon(dados: unknown): Pokemon {
  if (!ehObjeto(dados)) {
    throw new Error('Resposta inválida da PokéAPI.');
  }

  const id = dados.id;
  const nome = dados.name;
  if (typeof id !== 'number' || !Number.isInteger(id) || typeof nome !== 'string') {
    throw new Error('Resposta da PokéAPI sem id ou nome válidos.');
  }

  let imagem: string | null = null;
  const sprites = dados.sprites;
  if (ehObjeto(sprites)) {
    const outros = sprites.other;
    const arte = ehObjeto(outros) ? outros['official-artwork'] : undefined;
    const arteOficial = ehObjeto(arte) ? arte.front_default : undefined;
    const spritePadrao = sprites.front_default;
    if (typeof arteOficial === 'string') {
      imagem = arteOficial;
    } else if (typeof spritePadrao === 'string') {
      imagem = spritePadrao;
    }
  }

  const tipos: string[] = [];
  const listaTipos: unknown = dados.types;
  if (Array.isArray(listaTipos)) {
    const itens: unknown[] = listaTipos;
    for (const item of itens) {
      const tipo = ehObjeto(item) ? item.type : undefined;
      const nomeTipo = ehObjeto(tipo) ? tipo.name : undefined;
      if (typeof nomeTipo === 'string') {
        tipos.push(nomeTipo);
      }
    }
  }

  return { id, nome, imagem, tipos };
}

// Busca um Pokémon pelo nome ou número já normalizado.
export async function buscarPokemon(termo: string): Promise<Pokemon> {
  const resposta = await fetch(`${URL_BASE}/pokemon/${encodeURIComponent(termo)}`);

  if (resposta.status === 404) {
    throw new PokemonNaoEncontradoError(termo);
  }
  if (!resposta.ok) {
    throw new Error(`Falha ao consultar a PokéAPI (status ${resposta.status}).`);
  }

  const dados: unknown = await resposta.json();
  return converterPokemon(dados);
}

// Lista uma página de Pokémon para a seção Explorar, já com imagem e tipos.
export async function listarPokemons(offset: number, limite: number): Promise<PaginaPokemons> {
  const resposta = await fetch(`${URL_BASE}/pokemon?limit=${limite}&offset=${offset}`);
  if (!resposta.ok) {
    throw new Error(`Falha ao listar Pokémon (status ${resposta.status}).`);
  }

  const dados: unknown = await resposta.json();
  if (!ehObjeto(dados) || !Array.isArray(dados.results)) {
    throw new Error('Lista inválida recebida da PokéAPI.');
  }

  const itens: unknown[] = dados.results;
  const nomes: string[] = [];
  for (const item of itens) {
    const nome = ehObjeto(item) ? item.name : undefined;
    if (typeof nome === 'string') {
      nomes.push(nome);
    }
  }

  const resultados = await Promise.allSettled(nomes.map((nome) => buscarPokemon(nome)));
  const pokemons: Pokemon[] = [];
  for (const resultado of resultados) {
    if (resultado.status === 'fulfilled') {
      pokemons.push(resultado.value);
    }
  }

  if (nomes.length > 0 && pokemons.length === 0) {
    throw new Error('Nenhum Pokémon desta página pôde ser carregado.');
  }

  return { pokemons, temMais: typeof dados.next === 'string' };
}

let nomesEmCache: Promise<string[]> | null = null;

// Lista todos os nomes uma única vez, para o recurso "Você quis dizer…?".
export function listarNomesPokemon(): Promise<string[]> {
  if (!nomesEmCache) {
    nomesEmCache = (async () => {
      const resposta = await fetch(`${URL_BASE}/pokemon?limit=2000&offset=0`);
      if (!resposta.ok) {
        throw new Error(`Falha ao listar nomes (status ${resposta.status}).`);
      }
      const dados: unknown = await resposta.json();
      if (!ehObjeto(dados) || !Array.isArray(dados.results)) {
        throw new Error('Lista de nomes inválida.');
      }
      const itens: unknown[] = dados.results;
      const nomes: string[] = [];
      for (const item of itens) {
        const nome = ehObjeto(item) ? item.name : undefined;
        if (typeof nome === 'string') {
          nomes.push(nome);
        }
      }
      return nomes;
    })();
    nomesEmCache.catch(() => {
      nomesEmCache = null;
    });
  }
  return nomesEmCache;
}
