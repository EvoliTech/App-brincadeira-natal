import { useMemo, useState } from 'react';
import {
  Award,
  Check,
  Home,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import type { AvatarItem, Partida } from '../types/game';
import { calcularPlacar } from '../utils/gameLogic';
import { AvatarSticker } from '../components/AvatarSticker';
import { PartyBurst } from '../components/PartyBurst';

interface ResultadoScreenProps {
  partida: Partida;
  avatares: AvatarItem[];
  reduzirMovimento: boolean;
  onConfirmarDesempate: (
    perguntaTexto: string,
    acertadoresIds: string[],
    perguntaIdReserva?: string
  ) => Promise<void>;
  onJogarDeNovo: () => Promise<void>;
  onVoltarInicio: () => void;
}

export function ResultadoScreen({
  partida,
  avatares,
  reduzirMovimento,
  onConfirmarDesempate,
  onJogarDeNovo,
  onVoltarInicio,
}: ResultadoScreenProps) {
  const placar = useMemo(() => calcularPlacar(partida), [partida]);
  const desempateAtivo = Boolean(partida.desempate?.ativo);

  const [perguntaTexto, setPerguntaTexto] = useState(
    partida.perguntasReserva[0]?.texto ?? ''
  );
  const [perguntaReservaId, setPerguntaReservaId] = useState<string | undefined>(
    partida.perguntasReserva[0]?.id
  );
  const [acertadoresIds, setAcertadoresIds] = useState<string[]>([]);
  const [salvandoDesempate, setSalvandoDesempate] = useState(false);

  const detectiveAvatar = useMemo(
    () => avatares.find((a) => a.id === 'tio-detetive') ?? avatares[0],
    [avatares]
  );

  const vencedor = useMemo(
    () => partida.jogadores.find((j) => j.id === partida.vencedorId),
    [partida.jogadores, partida.vencedorId]
  );

  const placarVencedor = placar.find((item) => item.jogador.id === partida.vencedorId);

  const finalistas = useMemo(() => {
    const ids = new Set(partida.desempate?.finalistasIds ?? []);
    return partida.jogadores.filter((j) => ids.has(j.id));
  }, [partida.desempate?.finalistasIds, partida.jogadores]);

  const alternarAcertador = (jogadorId: string) => {
    setAcertadoresIds((prev) =>
      prev.includes(jogadorId)
        ? prev.filter((id) => id !== jogadorId)
        : [...prev, jogadorId]
    );
  };

  const handleConfirmarRodadaDesempate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoDesempate(true);
    try {
      await onConfirmarDesempate(perguntaTexto, acertadoresIds, perguntaReservaId);
      setAcertadoresIds([]);
      setPerguntaTexto('');
      setPerguntaReservaId(undefined);
    } finally {
      setSalvandoDesempate(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 pb-16 space-y-5">
      {/* TELA DE DESEMPATE */}
      {desempateAtivo && partida.desempate ? (
        <section className="party-card bg-white p-5 sm:p-6 space-y-5" aria-label="Desempate">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border-3 border-[#3B0764] bg-[#FFD60A] p-2.5">
              <Swords className="w-7 h-7 text-[#2E0249]" />
            </div>
            <div>
              <div className="text-xs font-black uppercase tracking-wide text-[#BE185D]">
                Empate no 1º lugar • Rodada {partida.desempate.rodadas.length + 1}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#3B0764]">
                Hora do desempate!
              </h1>
            </div>
          </div>

          <p className="text-sm font-bold text-[#5B21B6]">
            Os finalistas dão seus palpites simultaneamente em voz alta ou por escrito. Depois, o anfitrião marca quem acertou.
          </p>

          <div className="rounded-2xl border-2 border-[#3B0764] bg-[#F3E8FF] p-3.5">
            <div className="text-xs font-black uppercase text-[#5B21B6] mb-2">
              Disputando o título:
            </div>
            <div className="flex flex-wrap gap-2">
              {finalistas.map((f) => (
                <span
                  key={f.id}
                  className="rounded-full border-2 border-[#3B0764] bg-[#FFD60A] px-3 py-1 text-sm font-extrabold text-[#2E0249]"
                >
                  {f.nome}
                </span>
              ))}
            </div>
          </div>

          {partida.perguntasReserva.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-black uppercase text-[#3B0764]">
                Perguntas de reserva disponíveis ({partida.perguntasReserva.length}):
              </div>
              <div className="space-y-2">
                {partida.perguntasReserva.map((res) => {
                  const selecionada = perguntaReservaId === res.id;
                  return (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => {
                        setPerguntaReservaId(res.id);
                        setPerguntaTexto(res.texto);
                      }}
                      className={`party-card-sm w-full p-3 text-left text-sm font-extrabold cursor-pointer ${
                        selecionada ? 'bg-[#D4FCF8]' : 'bg-white'
                      }`}
                    >
                      {selecionada ? '✓ ' : ''}
                      {res.texto}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <form onSubmit={handleConfirmarRodadaDesempate} className="space-y-4">
            <div>
              <label
                htmlFor="desempate-pergunta"
                className="block text-sm font-extrabold text-[#3B0764] mb-1"
              >
                Pergunta do desempate (escolha uma reserva acima ou dite/escreva uma nova)
              </label>
              <textarea
                id="desempate-pergunta"
                rows={2}
                value={perguntaTexto}
                onChange={(e) => {
                  setPerguntaTexto(e.target.value);
                  setPerguntaReservaId(undefined);
                }}
                placeholder="Ex.: Quem já dormiu no meio da conversa de família no sofá?"
                className="w-full rounded-xl border-3 border-[#3B0764] bg-[#FFFDF7] p-3 text-base font-bold text-[#2E0249]"
              />
            </div>

            <div>
              <span className="block text-sm font-extrabold text-[#3B0764] mb-2">
                Quem acertou esta rodada de desempate?
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {finalistas.map((f) => {
                  const acertou = acertadoresIds.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => alternarAcertador(f.id)}
                      aria-pressed={acertou}
                      className={`party-btn p-3.5 text-base justify-between ${
                        acertou
                          ? 'bg-[#2EE6D6] text-[#2E0249]'
                          : 'bg-white text-[#3B0764]'
                      }`}
                    >
                      <span>{f.nome}</span>
                      <span className="text-xs font-black uppercase">
                        {acertou ? '✓ Acertou' : 'Marcar acerto'}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs font-bold text-[#5B21B6] mt-2">
                Dica: se apenas 1 acertar, sai o campeão! Se mais de 1 acertar, só eles seguem para a próxima rodada. Se ninguém acertar, os mesmos finalistas tentam de novo.
              </p>
            </div>

            <button
              type="submit"
              disabled={salvandoDesempate}
              className="party-btn bg-[#FF4FA3] text-white w-full py-4 text-lg"
            >
              <Check className="w-5 h-5" />
              {salvandoDesempate ? 'Apurando...' : 'Confirmar rodada de desempate'}
            </button>
          </form>
        </section>
      ) : (
        /* CARTA DIGITAL DETETIVE DA FAMÍLIA */
        <section
          className="party-card card-amarelo p-6 sm:p-8 text-center relative overflow-hidden space-y-4"
          aria-label="Carta Detetive da Família"
        >
          <PartyBurst ativo={true} reduzirMovimento={reduzirMovimento} variante="vencedor" />

          <div className="relative z-20 space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#3B0764] bg-[#FF4FA3] px-4 py-1 text-xs sm:text-sm font-black uppercase tracking-wide text-white">
              <Award className="w-4 h-4" /> Carta Digital Oficial
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#3B0764]">
              Detetive da Família
            </h1>

            <div className="flex justify-center py-2">
              <div className="rounded-3xl border-4 border-[#3B0764] bg-white p-3 shadow-[0_6px_0_#3B0764]">
                <AvatarSticker
                  avatar={detectiveAvatar}
                  sizeClass="w-32 h-32 sm:w-40 sm:h-40"
                  animacao="celebrate"
                />
              </div>
            </div>

            <div className="party-card-sm bg-white px-5 py-4 max-w-md mx-auto">
              <div className="text-xs font-black uppercase tracking-wider text-[#5B21B6]">
                {partida.tituloJogo}
              </div>
              <div className="font-display text-3xl sm:text-4xl font-bold text-[#2E0249] mt-1">
                {vencedor?.nome ?? placar[0]?.jogador.nome}
              </div>
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border-2 border-[#3B0764] bg-[#D4FCF8] px-3 py-1 text-sm font-black text-[#065F46]">
                <Trophy className="w-4 h-4" />
                {placarVencedor?.pontos ?? placar[0]?.pontos ?? 0} ponto(s)
                {(partida.desempate?.rodadas.length ?? 0) > 0 && ' • Venceu no desempate!'}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* RANKING GERAL */}
      <section className="party-card bg-white p-5 space-y-3" aria-label="Ranking da partida">
        <h2 className="font-display text-xl font-bold text-[#3B0764] flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#FF3B9A]" /> Ranking da partida
        </h2>

        <div className="space-y-2">
          {placar.map((item, idx) => {
            const eCampeao = item.jogador.id === partida.vencedorId;
            return (
              <div
                key={item.jogador.id}
                className={`party-card-sm p-3.5 flex items-center justify-between gap-3 ${
                  eCampeao ? 'bg-[#D4FCF8]' : 'bg-[#FFFDF7]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full border-2 border-[#3B0764] bg-[#FFD60A] flex items-center justify-center font-black text-sm text-[#2E0249]">
                    {idx + 1}º
                  </span>
                  <div>
                    <div className="font-extrabold text-base text-[#2E0249]">
                      {item.jogador.nome} {eCampeao ? '🏆' : ''}
                    </div>
                    <div className="text-xs font-bold text-[#5B21B6]">
                      {item.acertos} acerto(s) • {item.erros} erro(s)
                    </div>
                  </div>
                </div>

                <div className="font-display text-xl font-bold text-[#3B0764]">
                  {item.pontos} pt{item.pontos === 1 ? '' : 's'}
                </div>
              </div>
            );
          })}
        </div>

        {!desempateAtivo && (
          <div className="pt-3 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onJogarDeNovo}
              className="party-btn bg-[#FFD60A] text-[#2E0249] flex-1 py-3.5 text-base"
            >
              <RotateCcw className="w-5 h-5" /> Jogar de novo (placar zerado)
            </button>
            <button
              type="button"
              onClick={onVoltarInicio}
              className="party-btn bg-[#F3E8FF] text-[#3B0764] py-3.5 px-5 text-base"
            >
              <Home className="w-5 h-5" /> Voltar ao início
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
