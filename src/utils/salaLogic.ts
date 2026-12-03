import type { Jogo, Pergunta, Pessoa } from '../types/game';
import type {
  DesempateSala,
  EstadoSalaPublico,
  FaseSala,
  ParticipanteSala,
  PerguntaPublica,
  RevelacaoSala,
} from '../types/sala';
import { validarPergunta } from './gameLogic';

export interface SalaHostState {
  codigoSala: string;
  tituloJogo: string;
  pessoas: Pessoa[];
  perguntas: Pergunta[];
  fotosDataUrls: Record<string, string>;
  fase: FaseSala;
  participantes: ParticipanteSala[];
  perguntaIndiceAtual: number;
  votosPorPergunta: Record<number, Record<string, string>>;
  revelacaoAtual?: RevelacaoSala;
  desempate?: DesempateSala;
  vencedorId?: string;
  atualizadoEm: number;
}

const CHARS_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function gerarCodigoSala(tamanho = 5): string {
  let out = '';
  for (let i = 0; i < tamanho; i++) {
    out += CHARS_CODIGO[Math.floor(Math.random() * CHARS_CODIGO.length)];
  }
  return out;
}

export function criarSalaHost(
  jogo: Jogo,
  fotosDataUrls: Record<string, string>,
  codigoForcado?: string,
  anfitriaoJogador?: { id: string; nome: string; avatarId: string }
): SalaHostState {
  const perguntasValidas = jogo.perguntas
    .filter((p) => validarPergunta(p, jogo.pessoas).valida)
    .map((p) => ({
      ...p,
      alternativas: p.alternativas.map((a) => ({ ...a })),
    }));

  if (perguntasValidas.length === 0) {
    throw new Error('Adicione pelo menos 1 pergunta completa antes de abrir uma sala ao vivo.');
  }

  const participantes: ParticipanteSala[] = anfitriaoJogador
    ? [
        {
          id: anfitriaoJogador.id,
          nome: anfitriaoJogador.nome.trim() || 'Anfitrião',
          avatarId: anfitriaoJogador.avatarId,
          pontos: 0,
          acertos: 0,
          erros: 0,
          conectado: true,
          ehAnfitriao: true,
        },
      ]
    : [];

  return {
    codigoSala: codigoForcado ?? gerarCodigoSala(),
    tituloJogo: jogo.titulo || 'Sala da Família',
    pessoas: jogo.pessoas.map((p) => ({ ...p })),
    perguntas: perguntasValidas,
    fotosDataUrls,
    fase: 'lobby',
    participantes,
    perguntaIndiceAtual: 0,
    votosPorPergunta: {},
    atualizadoEm: Date.now(),
  };
}

function recalcularParticipantesComPlacar(
  participantes: ParticipanteSala[],
  perguntas: Pergunta[],
  votosPorPergunta: Record<number, Record<string, string>>,
  atePerguntaInclusa: number
): ParticipanteSala[] {
  const base = participantes.map((part) => ({
    ...part,
    pontos: 0,
    acertos: 0,
    erros: 0,
  }));

  const porId = new Map(base.map((p) => [p.id, p]));

  for (let idx = 0; idx <= atePerguntaInclusa; idx++) {
    const pergunta = perguntas[idx];
    const votos = votosPorPergunta[idx];
    if (!pergunta || !votos) continue;

    for (const [participanteId, altId] of Object.entries(votos)) {
      const p = porId.get(participanteId);
      if (!p) continue;
      if (altId === pergunta.alternativaCorretaId) {
        p.pontos += 1;
        p.acertos += 1;
      } else {
        p.erros += 1;
      }
    }
  }

  return base.sort((a, b) => b.pontos - a.pontos || a.nome.localeCompare(b.nome));
}

export function registrarEntradaParticipante(
  sala: SalaHostState,
  entrada: { participanteId: string; nome: string; avatarId: string; ehAnfitriao?: boolean }
): SalaHostState {
  const nomeLimpo = entrada.nome.trim().slice(0, 28) || 'Convidado';
  const existe = sala.participantes.some((p) => p.id === entrada.participanteId);

  const participantes = existe
    ? sala.participantes.map((p) =>
        p.id === entrada.participanteId
          ? {
              ...p,
              nome: nomeLimpo,
              avatarId: entrada.avatarId || p.avatarId,
              conectado: true,
            }
          : p
      )
    : [
        ...sala.participantes,
        {
          id: entrada.participanteId,
          nome: nomeLimpo,
          avatarId: entrada.avatarId || 'tio-do-bigode',
          pontos: 0,
          acertos: 0,
          erros: 0,
          conectado: true,
          ehAnfitriao: entrada.ehAnfitriao,
        },
      ];

  return {
    ...sala,
    participantes,
    atualizadoEm: Date.now(),
  };
}

export function marcarParticipanteDesconectado(
  sala: SalaHostState,
  participanteId: string
): SalaHostState {
  return {
    ...sala,
    participantes: sala.participantes.map((p) =>
      p.id === participanteId ? { ...p, conectado: false } : p
    ),
    atualizadoEm: Date.now(),
  };
}

export function removerParticipanteSala(
  sala: SalaHostState,
  participanteId: string
): SalaHostState {
  return {
    ...sala,
    participantes: sala.participantes.filter((p) => p.id !== participanteId),
    atualizadoEm: Date.now(),
  };
}

export function iniciarRodadaSala(sala: SalaHostState): SalaHostState {
  if (sala.participantes.length === 0) {
    throw new Error('Aguarde pelo menos 1 participante entrar na sala para iniciar.');
  }

  return {
    ...sala,
    fase: 'pergunta',
    perguntaIndiceAtual: 0,
    votosPorPergunta: {},
    revelacaoAtual: undefined,
    desempate: undefined,
    vencedorId: undefined,
    participantes: sala.participantes.map((p) => ({
      ...p,
      pontos: 0,
      acertos: 0,
      erros: 0,
    })),
    atualizadoEm: Date.now(),
  };
}

export function registrarVotoParticipante(
  sala: SalaHostState,
  participanteId: string,
  perguntaIndice: number,
  alternativaId: string
): SalaHostState {
  if (sala.fase !== 'pergunta' || perguntaIndice !== sala.perguntaIndiceAtual) {
    return sala;
  }

  const participa = sala.participantes.some((p) => p.id === participanteId);
  if (!participa) return sala;

  const votosAtuais = sala.votosPorPergunta[perguntaIndice] ?? {};
  // Impede votar mais de uma vez na mesma pergunta
  if (votosAtuais[participanteId]) {
    return sala;
  }

  const pergunta = sala.perguntas[perguntaIndice];
  if (!pergunta || !pergunta.alternativas.some((a) => a.id === alternativaId)) {
    return sala;
  }

  return {
    ...sala,
    votosPorPergunta: {
      ...sala.votosPorPergunta,
      [perguntaIndice]: {
        ...votosAtuais,
        [participanteId]: alternativaId,
      },
    },
    atualizadoEm: Date.now(),
  };
}

export function revelarPerguntaSala(sala: SalaHostState): SalaHostState {
  const pergunta = sala.perguntas[sala.perguntaIndiceAtual];
  if (!pergunta) return sala;

  const pessoasPorId = new Map(sala.pessoas.map((p) => [p.id, p]));
  const participantesPorId = new Map(sala.participantes.map((p) => [p.id, p]));
  const votos = sala.votosPorPergunta[sala.perguntaIndiceAtual] ?? {};

  const votosPorAlternativa: Record<string, string[]> = {};
  for (const alt of pergunta.alternativas) {
    votosPorAlternativa[alt.id] = [];
  }

  const acertadoresIds: string[] = [];
  for (const [partId, altId] of Object.entries(votos)) {
    const part = participantesPorId.get(partId);
    if (part && votosPorAlternativa[altId]) {
      votosPorAlternativa[altId].push(part.nome);
    }
    if (altId === pergunta.alternativaCorretaId) {
      acertadoresIds.push(partId);
    }
  }

  const altCorreta = pergunta.alternativas.find(
    (a) => a.id === pergunta.alternativaCorretaId
  );
  const pessoaCorreta = altCorreta ? pessoasPorId.get(altCorreta.pessoaId) : undefined;

  const fotosPorPessoaId: Record<string, string> = {};
  for (const alt of pergunta.alternativas) {
    const pessoa = pessoasPorId.get(alt.pessoaId);
    if (pessoa?.fotoId && sala.fotosDataUrls[pessoa.fotoId]) {
      fotosPorPessoaId[pessoa.id] = sala.fotosDataUrls[pessoa.fotoId];
    }
  }

  const participantesAtualizados = recalcularParticipantesComPlacar(
    sala.participantes,
    sala.perguntas,
    sala.votosPorPergunta,
    sala.perguntaIndiceAtual
  );

  const revelacaoAtual: RevelacaoSala = {
    alternativaCorretaId: pergunta.alternativaCorretaId,
    pessoaCorretaId: pessoaCorreta?.id ?? '',
    nomeCorreto: pessoaCorreta?.nome ?? 'Desconhecido',
    avatarCorretoId:
      altCorreta?.avatarIdOpcional ?? pessoaCorreta?.avatarId ?? 'tio-detetive',
    votosPorAlternativa,
    acertadoresIds,
    fotosPorPessoaId,
  };

  return {
    ...sala,
    fase: 'revelacao',
    participantes: participantesAtualizados,
    revelacaoAtual,
    atualizadoEm: Date.now(),
  };
}

export function avancarSala(sala: SalaHostState): SalaHostState {
  const proximo = sala.perguntaIndiceAtual + 1;
  if (proximo < sala.perguntas.length) {
    return {
      ...sala,
      fase: 'pergunta',
      perguntaIndiceAtual: proximo,
      revelacaoAtual: undefined,
      atualizadoEm: Date.now(),
    };
  }

  const ordenados = [...sala.participantes].sort(
    (a, b) => b.pontos - a.pontos || a.nome.localeCompare(b.nome)
  );
  if (ordenados.length === 0) {
    return { ...sala, fase: 'resultado', atualizadoEm: Date.now() };
  }

  const maior = ordenados[0].pontos;
  const empatados = ordenados.filter((p) => p.pontos === maior).map((p) => p.id);

  if (empatados.length === 1) {
    return {
      ...sala,
      fase: 'resultado',
      vencedorId: empatados[0],
      revelacaoAtual: undefined,
      desempate: undefined,
      atualizadoEm: Date.now(),
    };
  }

  return {
    ...sala,
    fase: 'desempate',
    revelacaoAtual: undefined,
    vencedorId: undefined,
    desempate: {
      rodadaNumero: 1,
      perguntaTexto: '',
      finalistasIds: empatados,
    },
    atualizadoEm: Date.now(),
  };
}

export function resolverDesempateSala(
  sala: SalaHostState,
  perguntaTexto: string,
  acertadoresIds: string[]
): SalaHostState {
  if (!sala.desempate) return sala;

  const finalistasSet = new Set(sala.desempate.finalistasIds);
  const validos = acertadoresIds.filter((id) => finalistasSet.has(id));

  if (validos.length === 1) {
    return {
      ...sala,
      fase: 'resultado',
      vencedorId: validos[0],
      desempate: undefined,
      atualizadoEm: Date.now(),
    };
  }

  const proximosFinalistas =
    validos.length > 1 ? validos : [...sala.desempate.finalistasIds];

  return {
    ...sala,
    fase: 'desempate',
    desempate: {
      rodadaNumero: sala.desempate.rodadaNumero + 1,
      perguntaTexto: perguntaTexto.trim(),
      finalistasIds: proximosFinalistas,
    },
    atualizadoEm: Date.now(),
  };
}

export function reiniciarSalaMesmoConjunto(sala: SalaHostState): SalaHostState {
  return iniciarRodadaSala(sala);
}

export function montarEstadoPublico(sala: SalaHostState): EstadoSalaPublico {
  const pessoasPorId = new Map(sala.pessoas.map((p) => [p.id, p]));
  const pergunta = sala.perguntas[sala.perguntaIndiceAtual];

  let perguntaAtual: PerguntaPublica | undefined;
  if (pergunta && (sala.fase === 'pergunta' || sala.fase === 'revelacao')) {
    perguntaAtual = {
      indice: sala.perguntaIndiceAtual,
      totalPerguntas: sala.perguntas.length,
      texto: pergunta.texto,
      categoria: pergunta.categoria,
      alternativas: pergunta.alternativas.map((alt) => {
        const pessoa = pessoasPorId.get(alt.pessoaId);
        return {
          id: alt.id,
          pessoaId: alt.pessoaId,
          nomePessoa: pessoa?.nome ?? 'Parente',
          avatarId: alt.avatarIdOpcional ?? pessoa?.avatarId ?? 'tio-do-bigode',
        };
      }),
    };
  }

  const jaVotaramIds = Object.keys(
    sala.votosPorPergunta[sala.perguntaIndiceAtual] ?? {}
  );

  return {
    codigoSala: sala.codigoSala,
    tituloJogo: sala.tituloJogo,
    fase: sala.fase,
    participantes: sala.participantes,
    perguntaAtual,
    revelacao: sala.fase === 'revelacao' ? sala.revelacaoAtual : undefined,
    desempate: sala.fase === 'desempate' ? sala.desempate : undefined,
    vencedorId: sala.vencedorId,
    jaVotaramIds,
    atualizadoEm: sala.atualizadoEm,
  };
}
