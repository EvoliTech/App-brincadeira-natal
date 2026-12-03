import type {
  DesempateRodada,
  Jogador,
  Jogo,
  PalpiteConfirmado,
  Partida,
  Pergunta,
  Pessoa,
  TurnoPartida,
} from '../types/game';

export interface ValidacaoPergunta {
  valida: boolean;
  erros: string[];
}

export interface PlacarJogador {
  jogador: Jogador;
  pontos: number;
  acertos: number;
  erros: number;
  totalRespondidas: number;
}

export interface DistribuicaoPartida {
  totalValidas: number;
  totalJogadores: number;
  perguntasPorJogador: number;
  perguntasEmJogo: number;
  perguntasReserva: number;
  podeIniciar: boolean;
  motivoBloqueio?: string;
}

export function gerarId(prefixo = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefixo}-${crypto.randomUUID()}`;
  }
  return `${prefixo}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function validarPergunta(pergunta: Pergunta, pessoas: Pessoa[]): ValidacaoPergunta {
  const erros: string[] = [];
  const pessoaIdsValidos = new Set(pessoas.map((p) => p.id));

  if (!pergunta.texto.trim()) {
    erros.push('Escreva o texto da pergunta.');
  }

  const totalAlt = pergunta.alternativas.length;
  if (totalAlt < 2) {
    erros.push('Escolha pelo menos 2 pessoas como alternativas.');
  } else if (totalAlt > 4) {
    erros.push('Cada pergunta aceita no máximo 4 alternativas.');
  }

  const vistos = new Set<string>();
  let temDuplicada = false;
  let temInexistente = false;

  for (const alt of pergunta.alternativas) {
    if (vistos.has(alt.pessoaId)) {
      temDuplicada = true;
    }
    vistos.add(alt.pessoaId);
    if (!pessoaIdsValidos.has(alt.pessoaId)) {
      temInexistente = true;
    }
  }

  if (temDuplicada) {
    erros.push('Não repita a mesma pessoa nas alternativas.');
  }
  if (temInexistente) {
    erros.push('Há alternativa ligada a uma pessoa removida.');
  }

  const gabaritoExiste =
    Boolean(pergunta.alternativaCorretaId) &&
    pergunta.alternativas.some((alt) => alt.id === pergunta.alternativaCorretaId);

  if (!gabaritoExiste) {
    erros.push('Marque qual é a resposta correta (gabarito).');
  }

  return {
    valida: erros.length === 0,
    erros,
  };
}

export function limparGabaritoSeNecessario(pergunta: Pergunta): Pergunta {
  const aindaExiste = pergunta.alternativas.some(
    (alt) => alt.id === pergunta.alternativaCorretaId
  );
  if (aindaExiste) {
    return pergunta;
  }
  return {
    ...pergunta,
    alternativaCorretaId: '',
  };
}

export function removerPessoaDePerguntas(perguntas: Pergunta[], pessoaId: string): Pergunta[] {
  return perguntas.map((pergunta) => {
    const filtradas = pergunta.alternativas.filter((alt) => alt.pessoaId !== pessoaId);
    if (filtradas.length === pergunta.alternativas.length) {
      return pergunta;
    }
    return limparGabaritoSeNecessario({
      ...pergunta,
      alternativas: filtradas,
    });
  });
}

export function calcularDistribuicaoPartida(
  perguntas: Pergunta[],
  pessoas: Pessoa[],
  jogadores: Jogador[]
): DistribuicaoPartida {
  const perguntasValidas = perguntas.filter((p) => validarPergunta(p, pessoas).valida);
  const totalValidas = perguntasValidas.length;
  const totalJogadores = jogadores.length;

  if (totalJogadores < 1) {
    return {
      totalValidas,
      totalJogadores,
      perguntasPorJogador: 0,
      perguntasEmJogo: 0,
      perguntasReserva: totalValidas,
      podeIniciar: false,
      motivoBloqueio: 'Adicione pelo menos 1 jogador ou equipe (recomendado 2 ou mais).',
    };
  }

  if (totalValidas < totalJogadores) {
    return {
      totalValidas,
      totalJogadores,
      perguntasPorJogador: 0,
      perguntasEmJogo: 0,
      perguntasReserva: totalValidas,
      podeIniciar: false,
      motivoBloqueio: `Você precisa de pelo menos ${totalJogadores} pergunta${totalJogadores > 1 ? 's' : ''} completa${totalJogadores > 1 ? 's' : ''} (1 por jogador).`,
    };
  }

  const perguntasPorJogador = Math.floor(totalValidas / totalJogadores);
  const perguntasEmJogo = perguntasPorJogador * totalJogadores;
  const perguntasReserva = totalValidas - perguntasEmJogo;

  return {
    totalValidas,
    totalJogadores,
    perguntasPorJogador,
    perguntasEmJogo,
    perguntasReserva,
    podeIniciar: true,
  };
}

export function criarPartida(jogo: Jogo, jogadores: Jogador[]): Partida {
  const perguntasValidas = jogo.perguntas.filter(
    (p) => validarPergunta(p, jogo.pessoas).valida
  );
  const dist = calcularDistribuicaoPartida(perguntasValidas, jogo.pessoas, jogadores);
  if (!dist.podeIniciar) {
    throw new Error(dist.motivoBloqueio || 'Não foi possível iniciar a partida.');
  }

  const perguntasEmJogo = perguntasValidas.slice(0, dist.perguntasEmJogo).map((p) => ({
    ...p,
    alternativas: p.alternativas.map((a) => ({ ...a })),
  }));
  const perguntasReserva = perguntasValidas.slice(dist.perguntasEmJogo).map((p) => ({
    ...p,
    alternativas: p.alternativas.map((a) => ({ ...a })),
  }));

  const turnos: TurnoPartida[] = [];
  for (let i = 0; i < perguntasEmJogo.length; i++) {
    const jogador = jogadores[i % jogadores.length];
    turnos.push({
      indice: i,
      jogadorId: jogador.id,
      perguntaId: perguntasEmJogo[i].id,
    });
  }

  const agora = Date.now();
  return {
    id: gerarId('partida'),
    jogoId: jogo.id,
    tituloJogo: jogo.titulo,
    pessoas: jogo.pessoas.map((p) => ({ ...p })),
    perguntas: perguntasEmJogo,
    perguntasReserva,
    jogadores: jogadores.map((j) => ({ ...j })),
    turnos,
    palpites: {},
    turnoAtualIndice: 0,
    encerrada: false,
    criadaEm: agora,
    atualizadaEm: agora,
  };
}

export function registrarPalpiteConfirmado(
  partida: Partida,
  turnoIndice: number,
  alternativaId: string
): Partida {
  // Impede mais de um palpite confirmado por turno (idempotente)
  if (partida.palpites[turnoIndice]) {
    return partida;
  }

  const turno = partida.turnos[turnoIndice];
  if (!turno) {
    return partida;
  }

  const pergunta = partida.perguntas.find((p) => p.id === turno.perguntaId);
  if (!pergunta) {
    return partida;
  }

  const alternativa = pergunta.alternativas.find((a) => a.id === alternativaId);
  if (!alternativa) {
    return partida;
  }

  const palpite: PalpiteConfirmado = {
    turnoIndice,
    jogadorId: turno.jogadorId,
    perguntaId: pergunta.id,
    alternativaId,
    pessoaEscolhidaId: alternativa.pessoaId,
    correta: alternativa.id === pergunta.alternativaCorretaId,
    confirmadoEm: Date.now(),
  };

  return {
    ...partida,
    palpites: {
      ...partida.palpites,
      [turnoIndice]: palpite,
    },
    atualizadaEm: Date.now(),
  };
}

export function calcularPlacar(partida: Partida): PlacarJogador[] {
  const mapa = new Map<string, PlacarJogador>();

  for (const jogador of partida.jogadores) {
    mapa.set(jogador.id, {
      jogador,
      pontos: 0,
      acertos: 0,
      erros: 0,
      totalRespondidas: 0,
    });
  }

  for (const palpite of Object.values(partida.palpites)) {
    const item = mapa.get(palpite.jogadorId);
    if (!item) continue;
    item.totalRespondidas += 1;
    if (palpite.correta) {
      item.pontos += 1;
      item.acertos += 1;
    } else {
      item.erros += 1;
    }
  }

  return Array.from(mapa.values()).sort((a, b) => b.pontos - a.pontos);
}

export function avancarTurnoOuFinalizar(partida: Partida): Partida {
  const proximoIndice = partida.turnoAtualIndice + 1;
  if (proximoIndice < partida.turnos.length) {
    return {
      ...partida,
      turnoAtualIndice: proximoIndice,
      atualizadaEm: Date.now(),
    };
  }

  // Todos os turnos foram jogados -> calcula vencedor ou inicia desempate
  const placar = calcularPlacar(partida);
  if (placar.length === 0) {
    return { ...partida, encerrada: true, atualizadaEm: Date.now() };
  }

  const maiorPontuacao = placar[0].pontos;
  const empatados = placar
    .filter((item) => item.pontos === maiorPontuacao)
    .map((item) => item.jogador.id);

  if (empatados.length === 1) {
    return {
      ...partida,
      encerrada: true,
      vencedorId: empatados[0],
      desempate: undefined,
      atualizadaEm: Date.now(),
    };
  }

  return {
    ...partida,
    encerrada: false,
    vencedorId: undefined,
    desempate: {
      ativo: true,
      finalistasIds: empatados,
      rodadas: [],
    },
    atualizadaEm: Date.now(),
  };
}

export function registrarRodadaDesempate(
  partida: Partida,
  perguntaTexto: string,
  acertadoresIds: string[],
  perguntaIdReserva?: string
): Partida {
  if (!partida.desempate || !partida.desempate.ativo) {
    return partida;
  }

  const finalistasSet = new Set(partida.desempate.finalistasIds);
  const acertadoresValidos = acertadoresIds.filter((id) => finalistasSet.has(id));

  const novaRodada: DesempateRodada = {
    rodadaNumero: partida.desempate.rodadas.length + 1,
    perguntaTexto: perguntaTexto.trim() || 'Pergunta de desempate falada pelo anfitrião',
    perguntaIdReserva,
    finalistasIds: [...partida.desempate.finalistasIds],
    acertadoresIds: acertadoresValidos,
    concluida: true,
  };

  const reservasRestantes = perguntaIdReserva
    ? partida.perguntasReserva.filter((p) => p.id !== perguntaIdReserva)
    : partida.perguntasReserva;

  const rodadas = [...partida.desempate.rodadas, novaRodada];

  if (acertadoresValidos.length === 1) {
    const vencedorId = acertadoresValidos[0];
    return {
      ...partida,
      perguntasReserva: reservasRestantes,
      encerrada: true,
      vencedorId,
      desempate: {
        ativo: false,
        finalistasIds: [vencedorId],
        rodadas,
        vencedorId,
      },
      atualizadaEm: Date.now(),
    };
  }

  // Mais de um acertou -> apenas os acertadores seguem; ninguém acertou -> mantém os mesmos finalistas
  const proximosFinalistas =
    acertadoresValidos.length > 1
      ? acertadoresValidos
      : [...partida.desempate.finalistasIds];

  return {
    ...partida,
    perguntasReserva: reservasRestantes,
    desempate: {
      ativo: true,
      finalistasIds: proximosFinalistas,
      rodadas,
    },
    atualizadaEm: Date.now(),
  };
}

export function reiniciarPartidaMesmoConjunto(partidaAnterior: Partida): Partida {
  const todasPerguntas = [...partidaAnterior.perguntas, ...partidaAnterior.perguntasReserva];
  const jogoReconstruido: Jogo = {
    id: partidaAnterior.jogoId,
    titulo: partidaAnterior.tituloJogo,
    pessoas: partidaAnterior.pessoas,
    perguntas: todasPerguntas,
    atualizadoEm: Date.now(),
  };
  return criarPartida(jogoReconstruido, partidaAnterior.jogadores);
}
