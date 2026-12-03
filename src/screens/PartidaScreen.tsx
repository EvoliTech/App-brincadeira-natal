import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  LogOut,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { AvatarItem, Partida } from '../types/game';
import { calcularPlacar } from '../utils/gameLogic';
import { AvatarSticker } from '../components/AvatarSticker';
import { PartyBurst } from '../components/PartyBurst';

interface PartidaScreenProps {
  partida: Partida;
  avatares: AvatarItem[];
  fotosUrls: Record<string, string>;
  reduzirMovimento: boolean;
  onConfirmarPalpite: (turnoIndice: number, alternativaId: string) => Promise<void>;
  onAvancarTurno: () => Promise<void>;
  onSairPartida: () => void;
}

const CORES_OPCAO = ['card-amarelo', 'card-magenta', 'card-turquesa', 'card-lilas'];

export function PartidaScreen({
  partida,
  avatares,
  fotosUrls,
  reduzirMovimento,
  onConfirmarPalpite,
  onAvancarTurno,
  onSairPartida,
}: PartidaScreenProps) {
  const [alternativaSelecionadaId, setAlternativaSelecionadaId] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [confirmarSaida, setConfirmarSaida] = useState(false);

  const turnoAtual = partida.turnos[partida.turnoAtualIndice];
  const palpiteConfirmado = partida.palpites[partida.turnoAtualIndice];
  const jaRevelado = Boolean(palpiteConfirmado);

  useEffect(() => {
    setAlternativaSelecionadaId(palpiteConfirmado?.alternativaId ?? null);
  }, [partida.turnoAtualIndice, palpiteConfirmado?.alternativaId]);

  const avataresPorId = useMemo(
    () => new Map(avatares.map((a) => [a.id, a])),
    [avatares]
  );
  const pessoasPorId = useMemo(
    () => new Map(partida.pessoas.map((p) => [p.id, p])),
    [partida.pessoas]
  );

  const placarGeral = useMemo(() => calcularPlacar(partida), [partida]);

  if (!turnoAtual) {
    return null;
  }

  const jogadorAtual = partida.jogadores.find((j) => j.id === turnoAtual.jogadorId);
  const perguntaAtual = partida.perguntas.find((p) => p.id === turnoAtual.perguntaId);
  const placarJogador = placarGeral.find((item) => item.jogador.id === turnoAtual.jogadorId);

  if (!jogadorAtual || !perguntaAtual) {
    return null;
  }

  // Usa 2 colunas em telas estreitas quando todos os nomes cabem sem corte
  const algumNomeLongo = perguntaAtual.alternativas.some((alt) => {
    const nome = pessoasPorId.get(alt.pessoaId)?.nome ?? '';
    return nome.length > 16;
  });

  const handleConfirmar = async () => {
    if (!alternativaSelecionadaId || jaRevelado || confirmando) return;
    setConfirmando(true);
    try {
      await onConfirmarPalpite(partida.turnoAtualIndice, alternativaSelecionadaId);
    } finally {
      setConfirmando(false);
    }
  };

  // Dados da revelação
  const altEscolhida = palpiteConfirmado
    ? perguntaAtual.alternativas.find((a) => a.id === palpiteConfirmado.alternativaId)
    : undefined;
  const pessoaEscolhida = altEscolhida
    ? pessoasPorId.get(altEscolhida.pessoaId)
    : undefined;
  const avatarEscolhido = pessoaEscolhida
    ? avataresPorId.get(altEscolhida?.avatarIdOpcional ?? pessoaEscolhida.avatarId)
    : undefined;
  const fotoEscolhidaUrl = pessoaEscolhida?.fotoId
    ? fotosUrls[pessoaEscolhida.fotoId]
    : undefined;

  const altCorreta = perguntaAtual.alternativas.find(
    (a) => a.id === perguntaAtual.alternativaCorretaId
  );
  const pessoaCorreta = altCorreta ? pessoasPorId.get(altCorreta.pessoaId) : undefined;
  const avatarCorreto = pessoaCorreta
    ? avataresPorId.get(altCorreta?.avatarIdOpcional ?? pessoaCorreta.avatarId)
    : undefined;

  const eUltimoTurno = partida.turnoAtualIndice >= partida.turnos.length - 1;

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 sm:py-6 pb-14 space-y-4">
      {/* Barra superior da partida */}
      <header className="party-card bg-white p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="rounded-xl border-2 border-[#3B0764] bg-[#FFD60A] px-3 py-1.5">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#3B0764]">
              Vez de
            </div>
            <div className="font-display text-lg font-bold text-[#2E0249] leading-tight">
              {jogadorAtual.nome}
            </div>
          </div>

          <div className="rounded-xl border-2 border-[#3B0764] bg-[#F3E8FF] px-3 py-1.5">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#5B21B6]">
              Pergunta
            </div>
            <div className="font-display text-lg font-bold text-[#2E0249] leading-tight">
              {partida.turnoAtualIndice + 1} de {partida.turnos.length}
            </div>
          </div>

          <div className="rounded-xl border-2 border-[#3B0764] bg-[#D4FCF8] px-3 py-1.5">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#065F46]">
              Placar
            </div>
            <div className="font-display text-lg font-bold text-[#2E0249] leading-tight inline-flex items-center gap-1">
              <Trophy className="w-4 h-4" />
              {placarJogador?.pontos ?? 0} pt{(placarJogador?.pontos ?? 0) === 1 ? '' : 's'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setConfirmarSaida(true)}
          className="party-btn bg-white px-3 py-2 text-xs font-extrabold text-[#5B21B6]"
        >
          <LogOut className="w-4 h-4" /> Sair
        </button>
      </header>

      {/* Cartão da Pergunta */}
      <main className="party-card bg-white p-5 sm:p-6 space-y-5 relative overflow-hidden">
        {jaRevelado && palpiteConfirmado && (
          <PartyBurst
            ativo={palpiteConfirmado.correta}
            reduzirMovimento={reduzirMovimento}
            variante="acerto"
          />
        )}

        <div className="space-y-2 relative z-20">
          <span className="inline-block rounded-full border-2 border-[#3B0764] bg-[#DFBDFF] px-3 py-0.5 text-xs font-black uppercase text-[#2E0249]">
            {perguntaAtual.categoria}
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#2E0249] leading-snug">
            {perguntaAtual.texto}
          </h1>
        </div>

        {/* Grade de alternativas (antes da revelação) */}
        {!jaRevelado ? (
          <div className="space-y-5 relative z-20">
            <div
              role="radiogroup"
              aria-label="Alternativas de resposta"
              className={`grid gap-3 ${
                algumNomeLongo ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2'
              }`}
            >
              {perguntaAtual.alternativas.map((alt, idx) => {
                const pessoa = pessoasPorId.get(alt.pessoaId);
                if (!pessoa) return null;
                const avatar = avataresPorId.get(alt.avatarIdOpcional ?? pessoa.avatarId);
                const selecionado = alternativaSelecionadaId === alt.id;
                const corClasse = CORES_OPCAO[idx % CORES_OPCAO.length];

                return (
                  <button
                    key={alt.id}
                    type="button"
                    role="radio"
                    aria-checked={selecionado}
                    onClick={() => setAlternativaSelecionadaId(alt.id)}
                    className={`party-card-sm ${corClasse} p-3.5 sm:p-4 flex flex-col items-center text-center gap-2 cursor-pointer transition relative ${
                      selecionado
                        ? 'ring-4 ring-[#FF3B9A] -translate-y-1 shadow-[0_8px_0_#3B0764]'
                        : 'hover:-translate-y-0.5'
                    }`}
                  >
                    {selecionado && (
                      <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#3B0764] bg-[#3B0764] text-white px-2.5 py-0.5 text-xs font-black">
                        <Check className="w-3.5 h-3.5" /> Selecionado
                      </span>
                    )}

                    <AvatarSticker
                      avatar={avatar}
                      sizeClass="w-20 h-20 sm:w-24 sm:h-24"
                      animacao={selecionado ? 'selected' : 'idle'}
                      delayMs={selecionado ? 0 : idx * 180}
                    />

                    <span className="font-display text-lg sm:text-xl font-bold text-[#2E0249] leading-tight break-words w-full">
                      {pessoa.nome}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!alternativaSelecionadaId || confirmando}
              onClick={handleConfirmar}
              className="party-btn bg-[#FF4FA3] text-white w-full py-4 text-lg sm:text-xl"
            >
              <Sparkles className="w-5 h-5" />
              {confirmando ? 'Confirmando...' : 'Confirmar palpite'}
            </button>
          </div>
        ) : (
          /* TELA DE REVELAÇÃO */
          palpiteConfirmado && (
            <div className="space-y-5 relative z-20" aria-live="polite">
              {/* Foto engraçada ou figurinha ampliada da pessoa ESCOLHIDA */}
              <div
                className={`party-card-sm p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4 ${
                  palpiteConfirmado.correta ? 'bg-[#D4FCF8]' : 'bg-[#FFF3A1]'
                }`}
              >
                <div className="shrink-0">
                  {fotoEscolhidaUrl ? (
                    <img
                      src={fotoEscolhidaUrl}
                      alt={`Foto engraçada de ${pessoaEscolhida?.nome ?? 'escolhido'}`}
                      className={`w-36 h-36 sm:w-44 sm:h-44 rounded-2xl border-4 border-[#3B0764] object-cover shadow-[0_5px_0_#3B0764] ${
                        palpiteConfirmado.correta ? 'anim-avatar-reveal' : 'anim-avatar-wrong'
                      }`}
                    />
                  ) : (
                    <AvatarSticker
                      avatar={avatarEscolhido}
                      sizeClass="w-36 h-36 sm:w-44 sm:h-44"
                      animacao={palpiteConfirmado.correta ? 'reveal' : 'wrong'}
                    />
                  )}
                </div>

                <div className="flex-1 text-center sm:text-left space-y-2">
                  <div className="text-xs font-black uppercase tracking-wider text-[#5B21B6]">
                    Seu palpite foi
                  </div>
                  <div className="flex items-center justify-center sm:justify-start gap-2.5">
                    {fotoEscolhidaUrl && (
                      <AvatarSticker avatar={avatarEscolhido} sizeClass="w-11 h-11 shrink-0" />
                    )}
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#2E0249]">
                      {pessoaEscolhida?.nome}
                    </h2>
                  </div>

                  {palpiteConfirmado.correta ? (
                    <div className="inline-flex items-center gap-2 rounded-2xl border-3 border-[#3B0764] bg-[#FFD60A] px-4 py-2 font-display text-xl font-bold text-[#2E0249] shadow-[0_3px_0_#3B0764]">
                      <Check className="w-6 h-6" /> Acertou! +1 ponto
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 rounded-2xl border-3 border-[#3B0764] bg-[#FFD8EB] px-4 py-2 font-display text-lg font-bold text-[#2E0249]">
                      <XCircle className="w-5 h-5" /> Errou! 0 pontos
                    </div>
                  )}
                </div>
              </div>

              {/* Se errou, revela quem foi de verdade mantendo a foto/figurinha selecionada visível */}
              {!palpiteConfirmado.correta && pessoaCorreta && (
                <div className="party-card-sm card-lilas p-4 flex items-center gap-4">
                  <AvatarSticker
                    avatar={avatarCorreto}
                    sizeClass="w-20 h-20 shrink-0"
                    animacao="reveal"
                  />
                  <div>
                    <div className="text-xs font-black uppercase tracking-wider text-[#5B21B6]">
                      Quem foi de verdade:
                    </div>
                    <div className="font-display text-2xl font-bold text-[#2E0249]">
                      {pessoaCorreta.nome}
                    </div>
                    <div className="text-xs font-bold text-[#3B0764]">
                      {avatarCorreto?.nome}
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={onAvancarTurno}
                className="party-btn bg-[#2EE6D6] text-[#2E0249] w-full py-4 text-lg sm:text-xl"
              >
                {eUltimoTurno ? 'Ver resultado final' : 'Próxima vez'}
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          )
        )}
      </main>

      {/* Modal de confirmação para sair da rodada */}
      {confirmarSaida && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-sair-partida"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2E0249]/70 p-4"
        >
          <div className="party-card w-full max-w-sm bg-white p-5 space-y-4">
            <h2 id="titulo-sair-partida" className="font-display text-xl font-bold text-[#3B0764]">
              Sair da rodada agora?
            </h2>
            <p className="text-sm font-bold text-[#5B21B6]">
              A partida fica salva neste aparelho caso você queira retomar da tela inicial depois.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmarSaida(false)}
                className="party-btn bg-white px-4 py-2.5 text-sm text-[#3B0764]"
              >
                Continuar jogando
              </button>
              <button
                type="button"
                onClick={onSairPartida}
                className="party-btn bg-[#FFD8EB] px-4 py-2.5 text-sm text-[#2E0249]"
              >
                Voltar ao início
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
