import './style.css';
import type { Pokemon } from './types';
import { buscarPokemon, listarNomesPokemon, listarPokemons, PokemonNaoEncontradoError } from './api';
import { carregarFavoritos, salvarFavoritos } from './storage';

const POKEMONS_POR_PAGINA = 20;

let favoritos: Pokemon[] = [];
const pokemonsConhecidos = new Map<number, Pokemon>();
let numeroBuscaAtual = 0;
let proximoOffset = 0;
let explorarCarregando = false;

// ---------- Utilitários ----------

function obterElemento<T extends HTMLElement>(seletor: string): T {
  const elemento = document.querySelector<T>(seletor);
  if (!elemento) {
    throw new Error(`Elemento ${seletor} não encontrado.`);
  }
  return elemento;
}

function formatarNome(nome: string): string {
  return nome
    .split('-')
    .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
    .join(' ');
}

function formatarNumero(id: number): string {
  return `Nº #${String(id).padStart(3, '0')}`;
}

function normalizarTermo(texto: string): string {
  const termo = texto.trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-');
  return /^\d+$/.test(termo) ? String(Number(termo)) : termo;
}

function distanciaEntre(a: string, b: string): number {
  const anterior: number[] = Array.from({ length: b.length + 1 }, (_, indice) => indice);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = anterior[0];
    anterior[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const acima = anterior[j];
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      anterior[j] = Math.min(acima + 1, anterior[j - 1] + 1, diagonal + custo);
      diagonal = acima;
    }
  }
  return anterior[b.length];
}

function sugerirNomes(termo: string, nomes: string[]): string[] {
  if (/^\d+$/.test(termo) || termo.length < 2) {
    return [];
  }
  const limite = Math.max(2, Math.floor(termo.length / 3));
  return nomes
    .map((nome) => {
      const distancia = distanciaEntre(termo, nome);
      const comecaIgual = termo.length >= 3 && nome.startsWith(termo);
      return { nome, pontos: comecaIgual ? Math.min(distancia, 1) : distancia };
    })
    .filter((item) => item.pontos <= limite)
    .sort((a, b) => a.pontos - b.pontos || a.nome.length - b.nome.length)
    .slice(0, 3)
    .map((item) => item.nome);
}

// ---------- Peças visuais reutilizadas ----------

function criarImagem(pokemon: Pokemon, classe: string): HTMLElement {
  const moldura = document.createElement('div');
  moldura.className = classe;
  if (pokemon.imagem) {
    const imagem = document.createElement('img');
    imagem.src = pokemon.imagem;
    imagem.alt = `Imagem de ${formatarNome(pokemon.nome)}`;
    imagem.loading = 'lazy';
    moldura.append(imagem);
  } else {
    const semImagem = document.createElement('span');
    semImagem.className = 'sem-imagem';
    semImagem.textContent = 'Sem imagem';
    moldura.append(semImagem);
  }
  return moldura;
}

function criarTipos(tipos: string[]): HTMLElement {
  const lista = document.createElement('div');
  lista.className = 'tipos';
  for (const tipo of tipos) {
    const etiqueta = document.createElement('span');
    etiqueta.className = 'tipo';
    etiqueta.dataset.tipo = tipo;
    etiqueta.textContent = formatarNome(tipo);
    lista.append(etiqueta);
  }
  return lista;
}

function criarBotaoFavorito(pokemon: Pokemon, compacto: boolean): HTMLButtonElement {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = compacto ? 'botao-favorito botao-favorito--compacto' : 'botao-favorito';
  botao.dataset.favoritoId = String(pokemon.id);
  if (compacto) {
    botao.dataset.compacto = 'true';
  }
  botao.dataset.nome = formatarNome(pokemon.nome);
  return botao;
}

// ---------- Favoritos ----------

function ehFavorito(id: number): boolean {
  return favoritos.some((favorito) => favorito.id === id);
}

function mostrarAvisoFavoritos(mensagem: string | null): void {
  const aviso = obterElemento<HTMLElement>('#aviso-favoritos');
  aviso.textContent = mensagem ?? '';
  aviso.hidden = mensagem === null;
}

function atualizarBotoesFavorito(): void {
  const botoes = document.querySelectorAll<HTMLButtonElement>('[data-favorito-id]');
  for (const botao of botoes) {
    const favoritado = ehFavorito(Number(botao.dataset.favoritoId));
    const nome = botao.dataset.nome ?? 'este Pokémon';
    botao.classList.toggle('favoritado', favoritado);
    botao.setAttribute('aria-pressed', String(favoritado));
    if (botao.dataset.compacto === 'true') {
      botao.textContent = favoritado ? '★' : '☆';
      botao.setAttribute('aria-label', favoritado ? `Remover ${nome} dos favoritos` : `Adicionar ${nome} aos favoritos`);
      botao.title = favoritado ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
    } else {
      botao.textContent = favoritado ? '★ Remover dos favoritos' : '☆ Adicionar aos favoritos';
    }
  }
}

function renderizarFavoritos(): void {
  const lista = obterElemento<HTMLUListElement>('#lista-favoritos');
  const vazio = obterElemento<HTMLElement>('#favoritos-vazio');
  const contador = obterElemento<HTMLElement>('#contador-favoritos');

  lista.replaceChildren();
  vazio.hidden = favoritos.length > 0;
  contador.textContent = favoritos.length > 0 ? `(${favoritos.length})` : '';

  for (const pokemon of favoritos) {
    const nome = formatarNome(pokemon.nome);
    const item = document.createElement('li');
    item.className = 'favorito-item';

    const textos = document.createElement('div');
    textos.className = 'favorito-textos';
    const titulo = document.createElement('strong');
    titulo.textContent = nome;
    const numero = document.createElement('span');
    numero.className = 'favorito-numero';
    numero.textContent = formatarNumero(pokemon.id);
    textos.append(titulo, numero);

    const botaoRemover = document.createElement('button');
    botaoRemover.type = 'button';
    botaoRemover.className = 'favorito-remover';
    botaoRemover.dataset.removerId = String(pokemon.id);
    botaoRemover.textContent = '✕';
    botaoRemover.title = 'Remover dos favoritos';
    botaoRemover.setAttribute('aria-label', `Remover ${nome} dos favoritos`);

    item.append(criarImagem(pokemon, 'favorito-imagem'), textos, botaoRemover);
    lista.append(item);
  }
}

function atualizarFavoritos(novaLista: Pokemon[]): void {
  const salvou = salvarFavoritos(novaLista);
  favoritos = novaLista;
  mostrarAvisoFavoritos(
    salvou ? null : 'Não foi possível salvar esta alteração neste navegador. Ela vale só até você recarregar a página.',
  );
  renderizarFavoritos();
  atualizarBotoesFavorito();
}

function alternarFavorito(id: number): void {
  if (ehFavorito(id)) {
    atualizarFavoritos(favoritos.filter((favorito) => favorito.id !== id));
    return;
  }
  const pokemon = pokemonsConhecidos.get(id);
  if (pokemon) {
    atualizarFavoritos([...favoritos, { ...pokemon, tipos: [...pokemon.tipos] }]);
  }
}

// ---------- Pesquisa ----------

function mostrarStatus(tipo: 'carregando' | 'sucesso' | 'erro' | null, mensagem = ''): void {
  const status = obterElemento<HTMLElement>('#status-busca');
  status.className = tipo ? `status status--${tipo}` : 'status';
  status.textContent = mensagem;
  status.hidden = tipo === null;
}

function limparResultado(): void {
  obterElemento<HTMLElement>('#resultado').replaceChildren();
  const sugestoes = obterElemento<HTMLElement>('#sugestoes');
  sugestoes.replaceChildren();
  sugestoes.hidden = true;
}

function definirCarregando(carregando: boolean): void {
  const campo = obterElemento<HTMLInputElement>('#campo-busca');
  const botao = obterElemento<HTMLButtonElement>('#botao-buscar');
  campo.disabled = carregando;
  botao.disabled = carregando;
  botao.textContent = carregando ? 'Buscando…' : 'Buscar';
}

function mostrarResultado(pokemon: Pokemon): void {
  const cartao = document.createElement('article');
  cartao.className = 'cartao-resultado';

  const info = document.createElement('div');
  info.className = 'resultado-info';

  const numero = document.createElement('span');
  numero.className = 'numero';
  numero.textContent = formatarNumero(pokemon.id);

  const nome = document.createElement('h3');
  nome.className = 'resultado-nome';
  nome.textContent = formatarNome(pokemon.nome);

  info.append(numero, nome, criarTipos(pokemon.tipos), criarBotaoFavorito(pokemon, false));
  cartao.append(criarImagem(pokemon, 'resultado-imagem'), info);
  obterElemento<HTMLElement>('#resultado').append(cartao);
  atualizarBotoesFavorito();
}

async function mostrarSugestoes(termo: string, numeroBusca: number): Promise<void> {
  try {
    const nomes = await listarNomesPokemon();
    if (numeroBusca !== numeroBuscaAtual) {
      return;
    }
    const sugestoes = sugerirNomes(termo, nomes);
    if (sugestoes.length === 0) {
      return;
    }
    const area = obterElemento<HTMLElement>('#sugestoes');
    const texto = document.createElement('span');
    texto.textContent = 'Você quis dizer:';
    area.append(texto);
    for (const sugestao of sugestoes) {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'sugestao';
      botao.dataset.sugestao = sugestao;
      botao.textContent = formatarNome(sugestao);
      area.append(botao);
    }
    area.hidden = false;
  } catch {
    // Sem sugestões: a mensagem de "não encontrado" já foi exibida.
  }
}

async function realizarBusca(textoDigitado: string): Promise<void> {
  const termo = normalizarTermo(textoDigitado);
  limparResultado();

  if (!termo) {
    mostrarStatus('erro', 'Digite o nome ou o número de um Pokémon.');
    obterElemento<HTMLInputElement>('#campo-busca').focus();
    return;
  }

  const numeroBusca = ++numeroBuscaAtual;
  definirCarregando(true);
  mostrarStatus('carregando', 'Buscando Pokémon…');

  try {
    const pokemon = await buscarPokemon(termo);
    if (numeroBusca !== numeroBuscaAtual) {
      return;
    }
    pokemonsConhecidos.set(pokemon.id, pokemon);
    mostrarStatus('sucesso', `Pokémon encontrado: ${formatarNome(pokemon.nome)}.`);
    mostrarResultado(pokemon);
  } catch (erro) {
    if (numeroBusca !== numeroBuscaAtual) {
      return;
    }
    if (erro instanceof PokemonNaoEncontradoError) {
      mostrarStatus('erro', `Nenhum Pokémon encontrado para "${textoDigitado.trim()}".`);
      void mostrarSugestoes(termo, numeroBusca);
    } else {
      mostrarStatus('erro', 'Não foi possível consultar a PokéAPI agora. Verifique sua conexão e tente novamente.');
    }
  } finally {
    if (numeroBusca === numeroBuscaAtual) {
      definirCarregando(false);
    }
  }
}

// ---------- Explorar ----------

function criarCartaoExplorar(pokemon: Pokemon): HTMLElement {
  const cartao = document.createElement('article');
  cartao.className = 'cartao-explorar';

  const numero = document.createElement('span');
  numero.className = 'numero numero--pequeno';
  numero.textContent = formatarNumero(pokemon.id);

  const nome = document.createElement('h3');
  nome.className = 'explorar-nome';
  nome.textContent = formatarNome(pokemon.nome);

  cartao.append(
    criarBotaoFavorito(pokemon, true),
    criarImagem(pokemon, 'explorar-imagem'),
    numero,
    nome,
    criarTipos(pokemon.tipos),
  );
  return cartao;
}

async function carregarMaisPokemons(): Promise<void> {
  if (explorarCarregando) {
    return;
  }
  explorarCarregando = true;

  const botao = obterElemento<HTMLButtonElement>('#botao-mais');
  const status = obterElemento<HTMLElement>('#status-explorar');
  const grade = obterElemento<HTMLElement>('#grade-explorar');

  botao.disabled = true;
  botao.textContent = 'Carregando…';
  status.className = 'status status--carregando';
  status.textContent = 'Carregando Pokémon…';
  status.hidden = false;

  try {
    const pagina = await listarPokemons(proximoOffset, POKEMONS_POR_PAGINA);
    for (const pokemon of pagina.pokemons) {
      pokemonsConhecidos.set(pokemon.id, pokemon);
      grade.append(criarCartaoExplorar(pokemon));
    }
    proximoOffset += POKEMONS_POR_PAGINA;
    atualizarBotoesFavorito();
    status.hidden = true;
    botao.textContent = 'Carregar mais';
    botao.hidden = !pagina.temMais;
  } catch {
    status.className = 'status status--erro';
    status.textContent = 'Não foi possível carregar os Pokémon agora.';
    botao.textContent = 'Tentar novamente';
    botao.hidden = false;
  } finally {
    botao.disabled = false;
    explorarCarregando = false;
  }
}

// ---------- Início ----------

function montarPagina(app: HTMLElement): void {
  app.innerHTML = `
    <header class="cabecalho">
      <h1>Meu PokéCatálogo</h1>
      <p>Consulte informações básicas de Pokémon e organize sua coleção de favoritos.</p>
      <p class="selo">⭐ Seus favoritos ficam salvos neste navegador.</p>
    </header>

    <div class="layout">
      <section class="painel area-busca" aria-labelledby="titulo-busca">
        <h2 id="titulo-busca">Pesquisar Pokémon</h2>
        <form id="formulario-busca" class="formulario" novalidate>
          <label for="campo-busca">Nome ou número do Pokémon</label>
          <div class="linha-busca">
            <input id="campo-busca" type="search" autocomplete="off" placeholder="Ex.: pikachu" />
            <button id="botao-buscar" class="botao-principal" type="submit">Buscar</button>
          </div>
          <small>Exemplos: pikachu ou 25.</small>
        </form>
        <div id="status-busca" class="status" role="status" aria-live="polite" hidden></div>
        <div id="sugestoes" class="sugestoes" hidden></div>
        <div id="resultado" aria-live="polite"></div>
      </section>

      <aside class="painel area-favoritos" aria-labelledby="titulo-favoritos">
        <h2 id="titulo-favoritos">Meus favoritos <span id="contador-favoritos" class="contador"></span></h2>
        <p id="favoritos-vazio" class="favoritos-vazio">Nenhum favorito por enquanto. Toque na estrela ☆ de um Pokémon para salvá-lo aqui.</p>
        <ul id="lista-favoritos" class="lista-favoritos"></ul>
        <p id="aviso-favoritos" class="aviso-favoritos" role="alert" hidden></p>
      </aside>

      <section class="painel area-explorar" aria-labelledby="titulo-explorar">
        <h2 id="titulo-explorar">Explorar Pokémon</h2>
        <p class="descricao">Navegue pela Pokédex sem precisar pesquisar.</p>
        <div id="grade-explorar" class="grade-explorar"></div>
        <div id="status-explorar" class="status" role="status" aria-live="polite" hidden></div>
        <button id="botao-mais" class="botao-secundario" type="button">Carregar mais</button>
      </section>
    </div>
  `;
}

function tratarCliques(evento: MouseEvent): void {
  const alvo = evento.target;
  if (!(alvo instanceof Element)) {
    return;
  }

  const botaoFavorito = alvo.closest<HTMLElement>('[data-favorito-id]');
  if (botaoFavorito) {
    alternarFavorito(Number(botaoFavorito.dataset.favoritoId));
    return;
  }

  const botaoRemover = alvo.closest<HTMLElement>('[data-remover-id]');
  if (botaoRemover) {
    const id = Number(botaoRemover.dataset.removerId);
    atualizarFavoritos(favoritos.filter((favorito) => favorito.id !== id));
    return;
  }

  const botaoSugestao = alvo.closest<HTMLElement>('[data-sugestao]');
  if (botaoSugestao) {
    const nome = botaoSugestao.dataset.sugestao ?? '';
    obterElemento<HTMLInputElement>('#campo-busca').value = nome;
    void realizarBusca(nome);
  }
}

function iniciarAplicacao(): void {
  const app = document.querySelector<HTMLElement>('#app');
  if (!app) {
    throw new Error('Elemento principal #app não encontrado.');
  }

  montarPagina(app);

  const leitura = carregarFavoritos();
  favoritos = leitura.favoritos;
  for (const favorito of favoritos) {
    pokemonsConhecidos.set(favorito.id, favorito);
  }
  renderizarFavoritos();
  mostrarAvisoFavoritos(leitura.aviso);

  app.addEventListener('click', tratarCliques);

  obterElemento<HTMLFormElement>('#formulario-busca').addEventListener('submit', (evento) => {
    evento.preventDefault();
    void realizarBusca(obterElemento<HTMLInputElement>('#campo-busca').value);
  });

  obterElemento<HTMLButtonElement>('#botao-mais').addEventListener('click', () => {
    void carregarMaisPokemons();
  });

  void carregarMaisPokemons();
}

iniciarAplicacao();
