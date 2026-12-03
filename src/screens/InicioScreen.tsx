import { useState } from 'react';
import {
  Download,
  Play,
  PlusCircle,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { AvatarItem, Jogo, Partida } from '../types/game';
import { AvatarSticker } from '../components/AvatarSticker';

interface InicioScreenProps {
  avatares: AvatarItem[];
  rascunho: Jogo | null;
  partidaEmAndamento: Partida | null;
  podeInstalarPwa: boolean;
  onInstalarPwa: () => void;
  onMontarNovoJogo: (tituloSessao: string) => void;
  onContinuarRascunho: () => void;
  onRetomarPartida: () => void;
  onEntrarSala: () => void;
  onAbrirDemoRapida: () => void;
}

export function InicioScreen({
  avatares,
  rascunho,
  partidaEmAndamento,
  podeInstalarPwa,
  onInstalarPwa,
  onMontarNovoJogo,
  onContinuarRascunho,
  onRetomarPartida,
  onEntrarSala,
  onAbrirDemoRapida,
}: InicioScreenProps) {
  const [pedindoTitulo, setPedindoTitulo] = useState(false);
  const [tituloSessao, setTituloSessao] = useState('Ceia da família Moreno');

  const destaqueAvatares = [
    avatares[0], // Tio do Bigode
    avatares[1], // Tia dos Bobes
    avatares[2], // Vó Estrela
    avatares[7], // Detetive da Família
  ].filter(Boolean);

  const handleConfirmarNovo = (e: React.FormEvent) => {
    e.preventDefault();
    onMontarNovoJogo(tituloSessao.trim() || 'Ceia da família');
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10 space-y-6">
      <header className="party-card bg-white p-6 sm:p-8 text-center relative overflow-hidden">
        <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#3B0764] bg-[#FFD60A] px-4 py-1 text-xs sm:text-sm font-black uppercase tracking-wide text-[#2E0249] mb-4">
          <Sparkles className="w-4 h-4" /> Jogo de festa brasileiro
        </div>

        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#3B0764] leading-tight">
          Quem é da Família?
        </h1>
        <p className="mt-3 text-base sm:text-lg font-bold text-[#5B21B6] max-w-lg mx-auto">
          Perguntas sobre episódios reais da família para dar risada no Natal, no Réveillon e em qualquer encontro!
        </p>

        <div className="mt-6 flex items-center justify-center gap-2 sm:gap-4">
          {destaqueAvatares.map((av, idx) => (
            <div
              key={av.id}
              className="rounded-2xl border-3 border-[#3B0764] bg-[#FFF9EB] p-1.5 shadow-[0_4px_0_#3B0764]"
            >
              <AvatarSticker
                avatar={av}
                sizeClass="w-16 h-16 sm:w-20 sm:h-20"
                animacao="idle"
                delayMs={idx * 220}
              />
            </div>
          ))}
        </div>
      </header>

      <section className="space-y-3" aria-label="Ações iniciais">
        {partidaEmAndamento && !partidaEmAndamento.encerrada && (
          <div className="party-card card-turquesa p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-black uppercase tracking-wide text-[#3B0764]">
                Partida em andamento
              </div>
              <div className="font-display text-xl font-bold text-[#2E0249]">
                {partidaEmAndamento.tituloJogo}
              </div>
              <div className="text-sm font-bold text-[#3B0764]">
                {partidaEmAndamento.desempate?.ativo
                  ? 'Em desempate pelo 1º lugar'
                  : `Pergunta ${Math.min(
                      partidaEmAndamento.turnoAtualIndice + 1,
                      partidaEmAndamento.turnos.length
                    )} de ${partidaEmAndamento.turnos.length} • ${
                      partidaEmAndamento.jogadores.length
                    } jogadores`}
              </div>
            </div>
            <button
              type="button"
              onClick={onRetomarPartida}
              className="party-btn bg-[#FFD60A] px-5 py-3.5 text-base text-[#2E0249] shrink-0"
            >
              <Play className="w-5 h-5" /> Retomar partida
            </button>
          </div>
        )}

        {rascunho && (
          <div className="party-card card-lilas p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-black uppercase tracking-wide text-[#3B0764]">
                Rascunho salvo neste aparelho
              </div>
              <div className="font-display text-xl font-bold text-[#2E0249]">
                {rascunho.titulo}
              </div>
              <div className="text-sm font-bold text-[#3B0764]">
                {rascunho.pessoas.length} pessoa(s) • {rascunho.perguntas.length} pergunta(s)
              </div>
            </div>
            <button
              type="button"
              onClick={onContinuarRascunho}
              className="party-btn bg-white px-5 py-3.5 text-base text-[#3B0764] shrink-0"
            >
              <Wrench className="w-5 h-5" /> Continuar rascunho
            </button>
          </div>
        )}

        {!pedindoTitulo ? (
          <div className="party-card card-amarelo p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#2E0249]">
                Preparar uma nova festa
              </h2>
              <p className="text-sm font-bold text-[#3B0764] mt-1">
                Cadastre os parentes com figurinhas ou fotos e escolha as perguntas da família.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPedindoTitulo(true)}
              className="party-btn bg-[#FF4FA3] px-6 py-4 text-lg text-white shrink-0"
            >
              <PlusCircle className="w-5 h-5" /> Montar meu jogo
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleConfirmarNovo}
            className="party-card card-amarelo p-5 sm:p-6 space-y-4"
          >
            <div>
              <label
                htmlFor="titulo-nova-sessao"
                className="block font-display text-xl font-bold text-[#2E0249] mb-1.5"
              >
                Dê um nome para esta sessão:
              </label>
              <input
                id="titulo-nova-sessao"
                type="text"
                value={tituloSessao}
                onChange={(e) => setTituloSessao(e.target.value)}
                placeholder="Ex.: Ceia da família Moreno"
                autoFocus
                className="w-full rounded-xl border-3 border-[#3B0764] bg-white px-4 py-3 text-base font-extrabold text-[#2E0249]"
              />
            </div>

            {rascunho && (
              <p className="text-xs font-extrabold text-[#3B0764]">
                Atenção: iniciar um jogo novo substitui o rascunho anterior salvo neste aparelho.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPedindoTitulo(false)}
                className="party-btn bg-white px-4 py-2.5 text-sm text-[#3B0764]"
              >
                Voltar
              </button>
              <button
                type="submit"
                className="party-btn bg-[#2EE6D6] px-5 py-3 text-base text-[#2E0249]"
              >
                <Sparkles className="w-5 h-5" /> Começar configuração
              </button>
            </div>
          </form>
        )}

        <div className="party-card card-turquesa p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#2E0249]">
              Já tem uma sala aberta?
            </h2>
            <p className="text-sm font-bold text-[#3B0764] mt-0.5">
              Entre pelo seu próprio celular usando o código da sala ou escaneando o QR Code do anfitrião.
            </p>
          </div>
          <button
            type="button"
            onClick={onEntrarSala}
            className="party-btn bg-white px-5 py-3.5 text-base text-[#3B0764] shrink-0"
          >
            <QrCode className="w-5 h-5" /> Entrar com código
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onAbrirDemoRapida}
            className="party-btn bg-white px-4 py-2.5 text-sm text-[#5B21B6]"
          >
            <RotateCcw className="w-4 h-4" /> Carregar exemplo pronto para testar
          </button>

          {podeInstalarPwa && (
            <button
              type="button"
              onClick={onInstalarPwa}
              className="party-btn bg-[#F3E8FF] px-4 py-2.5 text-sm text-[#3B0764]"
            >
              <Download className="w-4 h-4" /> Instalar na tela inicial
            </button>
          )}
        </div>
      </section>

      <footer className="party-card-sm bg-white/90 p-4 flex items-start gap-3 text-xs sm:text-sm font-bold text-[#5B21B6]">
        <ShieldCheck className="w-5 h-5 shrink-0 text-[#3B0764] mt-0.5" />
        <div>
          <strong className="text-[#3B0764]">Privacidade no seu aparelho:</strong> Não precisa de
          cadastro nem envio para servidor. As fotos, perguntas e partidas ficam salvas apenas neste
          navegador (IndexedDB). Apagar os dados do navegador remove as fotos e configurações
          locais. Use nomes e fotos com autorização de quem aparece.
        </div>
      </footer>
    </div>
  );
}
