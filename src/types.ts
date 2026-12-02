// Modelos de dados usados pela aplicação.

export interface Pokemon {
  id: number;
  nome: string;
  imagem: string | null;
  tipos: string[];
}

export interface PaginaPokemons {
  pokemons: Pokemon[];
  temMais: boolean;
}
