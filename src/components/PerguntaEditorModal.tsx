import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  Alternativa,
  AvatarItem,
  CategoriaPergunta,
  Pergunta,
  Pessoa,
} from '../types/game';
import {
  gerarId,
  limparGabaritoSeNecessario,
  validarPergunta,
} from '../utils/gameLogic';
import { AvatarSticker } from './AvatarSticker';

interface PerguntaEditorModalProps {
  perguntaInicial: Pergunta;
  pessoas: Pessoa[];
  avatares: AvatarItem[];
  onSalvar: (pergunta: Pergunta) => void;
  onCancelar: () => void;
}

const CATEGORIAS: CategoriaPergunta[] = ['Natal', 'Réveillon', 'Histórias da família'];
const CORES_CARTAO = ['card-amarelo', 'card-magenta', 'card-turquesa', 'card-lilas'];

export function PerguntaEditorModal({
  perguntaInicial,
  pessoas,
  avatares,
  onSalvar,
  onCancelar,
}: PerguntaEditorModalProps) {
  const [texto, setTexto] = useState(perguntaInicial.texto);
  const [categoria, setCategoria] = useState<CategoriaPergunta>(perguntaInicial.categoria);
  const [alternativas, setAlternativas] = useState<Alternativa[]>(
    perguntaInicial.alternativas
  );
  const [alternativaCorretaId, setAlternativaCorretaId] = useState(
    perguntaInicial.alternativaCorretaId
  );
  const [trocandoAvatarAltId, setTrocandoAvatarAltId] = useState<string | null>(null);
  const [mostrarPrevia, setMostrarPrevia] = useState(false);
  const [avisoLimite, setAvisoLimite] = useState<string | null>(null);
  const [avisoGabaritoLimpo, setAvisoGabaritoLimpo] = useState(false);

  const avataresPorId = useMemo(
    () => new Map(avatares.map((a) => [a.id, a])),
    [avatares]
  );
  const pessoasPorId = useMemo(
    () => new Map(pessoas.map((p) => [p.id, p])),
    [pessoas]
  );

  const rascunhoAtual: Pergunta = {
    ...perguntaInicial,
    texto,
    categoria,
    alternativas,
    alternativaCorretaId,
  };

  const validacao = validarPergunta(rascunhoAtual, pessoas);

  const alternarPessoa = (pessoa: Pessoa) => {
    setAvisoLimite(null);
    const existente = alternativas.find((a) => a.pessoaId === pessoa.id);

    if (existente) {
      const proximas = alternativas.filter((a) => a.pessoaId !== pessoa.id);
      const limpa = limparGabaritoSeNecessario({
        ...rascunhoAtual,
        alternativas: proximas,
      });
      if (alternativaCorretaId && !limpa.alternativaCorretaId) {
        setAvisoGabaritoLimpo(true);
      }
      setAlternativas(proximas);
      setAlternativaCorretaId(limpa.alternativaCorretaId);
      if (trocandoAvatarAltId === existente.id) {
        setTrocandoAvatarAltId(null);
      }
      return;
    }

    if (alternativas.length >= 4) {
      setAvisoLimite('Cada pergunta pode ter no máximo 4 alternativas.');
      return;
    }

    const nova: Alternativa = {
      id: gerarId('alt'),
      pessoaId: pessoa.id,
    };
    setAlternativas([...alternativas, nova]);
  };

  const trocarAvatarAlternativa = (altId: string, novoAvatarId?: string) => {
    setAlternativas((prev) =>
      prev.map((alt) =>
        alt.id === altId ? { ...alt, avatarIdOpcional: novoAvatarId } : alt
      )
    );
    setTrocandoAvatarAltId(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validacao.valida) return;
    onSalvar({
      ...rascunhoAtual,
      texto: texto.trim(),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-editor-pergunta"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#2E0249]/75 p-3 sm:p-6 backdrop-blur-xs"
    >
      <div className="party-card w-full max-w-2xl bg-[#FFFDF7] p-4 sm:p-6 my-4">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 id="titulo-editor-pergunta" className="text-2xl font-bold text-[#3B0764]">
            Editor da pergunta
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMostrarPrevia((v) => !v)}
              className="party-btn bg-[#FFF3A1] px-3 py-2 text-sm text-[#3B0764]"
            >
              {mostrarPrevia ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {mostrarPrevia ? 'Voltar à edição' : 'Ver prévia'}
            </button>
            <button
              type="button"
              onClick={onCancelar}
              aria-label="Fechar editor"
              className="party-btn bg-[#F3E8FF] px-2.5 py-2 text-[#3B0764]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {mostrarPrevia ? (
          <div className="space-y-4">
            <div className="party-card bg-white p-5">
              <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#3B0764] bg-[#DFBDFF] px-3 py-1 text-xs font-extrabold uppercase text-[#2E0249] mb-3">
                <Sparkles className="w-3.5 h-3.5" /> Prévia da tela de jogo • {categoria}
              </div>
              <p className="font-display text-2xl sm:text-3xl font-bold text-[#2E0249] leading-snug mb-5">
                {texto.trim() || 'Escreva o texto da pergunta para visualizar aqui.'}
              </p>

              <div className="grid grid-cols-2 gap-3">
                {alternativas.map((alt, idx) => {
                  const pessoa = pessoasPorId.get(alt.pessoaId);
                  if (!pessoa) return null;
                  const avatar = avataresPorId.get(alt.avatarIdOpcional ?? pessoa.avatarId);
                  return (
                    <div
                      key={alt.id}
                      className={`party-card-sm ${CORES_CARTAO[idx % CORES_CARTAO.length]} p-3 flex flex-col items-center text-center gap-2`}
                    >
                      <AvatarSticker
                        avatar={avatar}
                        sizeClass="w-20 h-20 sm:w-24 sm:h-24"
                        animacao="idle"
                        delayMs={idx * 180}
                      />
                      <span className="font-extrabold text-base text-[#2E0249] leading-tight">
                        {pessoa.nome}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setMostrarPrevia(false)}
                className="party-btn bg-[#2EE6D6] px-5 py-3 text-[#2E0249]"
              >
                Voltar à edição
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="editor-pergunta-texto"
                className="block text-sm font-extrabold uppercase tracking-wide text-[#5B21B6] mb-1.5"
              >
                Texto da pergunta
              </label>
              <textarea
                id="editor-pergunta-texto"
                rows={3}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Ex.: Quem já soltou “é pavê ou pacumê?” antes mesmo da sobremesa?"
                className="w-full rounded-xl border-3 border-[#3B0764] bg-white p-3 text-base font-bold text-[#2E0249] placeholder:text-[#7C3AED]/50"
              />
            </div>

            <div>
              <span className="block text-sm font-extrabold uppercase tracking-wide text-[#5B21B6] mb-2">
                Categoria
              </span>
              <div className="flex flex-wrap gap-2">
                {CATEGORIAS.map((cat) => {
                  const ativa = categoria === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoria(cat)}
                      className={`party-btn px-3.5 py-2 text-sm ${
                        ativa
                          ? 'bg-[#FFD60A] text-[#2E0249]'
                          : 'bg-white text-[#5B21B6]'
                      }`}
                    >
                      {ativa && <Check className="w-4 h-4" />}
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-sm font-extrabold uppercase tracking-wide text-[#5B21B6]">
                  1. Escolha 2 a 4 pessoas ({alternativas.length}/4)
                </span>
                {pessoas.length < 2 && (
                  <span className="text-xs font-bold text-[#BE185D]">
                    Cadastre pelo menos 2 pessoas na aba “Pessoas da família”.
                  </span>
                )}
              </div>

              {avisoLimite && (
                <div
                  role="alert"
                  className="mb-3 rounded-xl border-2 border-[#3B0764] bg-[#FFD8EB] px-3 py-2 text-sm font-bold text-[#2E0249]"
                >
                  {avisoLimite}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {pessoas.map((pessoa) => {
                  const escolhida = alternativas.some((a) => a.pessoaId === pessoa.id);
                  const avatar = avataresPorId.get(pessoa.avatarId);
                  return (
                    <button
                      key={pessoa.id}
                      type="button"
                      onClick={() => alternarPessoa(pessoa)}
                      aria-pressed={escolhida}
                      className={`party-card-sm p-2.5 flex items-center gap-2.5 text-left transition cursor-pointer ${
                        escolhida
                          ? 'bg-[#D4FCF8] ring-2 ring-[#3B0764]'
                          : 'bg-white hover:bg-[#FFF9EB]'
                      }`}
                    >
                      <AvatarSticker avatar={avatar} sizeClass="w-11 h-11 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="font-extrabold text-sm text-[#2E0249] truncate">
                          {pessoa.nome}
                        </div>
                        <div className="text-xs font-bold text-[#5B21B6]">
                          {escolhida ? 'Selecionada' : 'Tocar p/ incluir'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-sm font-extrabold uppercase tracking-wide text-[#5B21B6] mb-2">
                2. Marque a resposta correta (Gabarito) e personalize avatares se quiser
              </span>

              {avisoGabaritoLimpo && !alternativaCorretaId && (
                <div
                  role="status"
                  className="mb-3 flex items-center gap-2 rounded-xl border-2 border-[#3B0764] bg-[#FFF3A1] px-3 py-2 text-sm font-bold text-[#2E0249]"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  A pessoa correta anterior foi removida das opções. Escolha o novo gabarito abaixo.
                </div>
              )}

              {alternativas.length === 0 ? (
                <p className="rounded-xl border-2 border-dashed border-[#7C3AED] bg-white p-4 text-sm font-bold text-[#5B21B6]">
                  Selecione de 2 a 4 pessoas acima para configurar as alternativas.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {alternativas.map((alt, idx) => {
                    const pessoa = pessoasPorId.get(alt.pessoaId);
                    if (!pessoa) return null;
                    const avatarAtual = avataresPorId.get(
                      alt.avatarIdOpcional ?? pessoa.avatarId
                    );
                    const eCorreta = alternativaCorretaId === alt.id;
                    const editandoAvatar = trocandoAvatarAltId === alt.id;

                    return (
                      <div
                        key={alt.id}
                        className={`party-card-sm p-3 ${
                          eCorreta ? 'bg-[#FFF3A1]' : 'bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <AvatarSticker
                              avatar={avatarAtual}
                              sizeClass="w-14 h-14 shrink-0"
                              animacao={eCorreta ? 'selected' : 'none'}
                            />
                            <div className="min-w-0">
                              <div className="font-extrabold text-base text-[#2E0249]">
                                {idx + 1}. {pessoa.nome}
                              </div>
                              <div className="text-xs font-bold text-[#5B21B6]">
                                Figurinha: {avatarAtual?.nome ?? 'Padrão'}
                                {alt.avatarIdOpcional ? ' (personalizada nesta pergunta)' : ''}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setTrocandoAvatarAltId(editandoAvatar ? null : alt.id)
                              }
                              className="party-btn bg-[#F3E8FF] px-3 py-1.5 text-xs text-[#3B0764]"
                            >
                              {editandoAvatar ? 'Fechar avatares' : 'Trocar avatar'}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setAlternativaCorretaId(alt.id);
                                setAvisoGabaritoLimpo(false);
                              }}
                              aria-pressed={eCorreta}
                              className={`party-btn px-3.5 py-2 text-xs sm:text-sm ${
                                eCorreta
                                  ? 'bg-[#2EE6D6] text-[#2E0249]'
                                  : 'bg-white text-[#3B0764]'
                              }`}
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              {eCorreta ? 'Correta!' : 'Marcar correta'}
                            </button>
                          </div>
                        </div>

                        {editandoAvatar && (
                          <div className="mt-3 pt-3 border-t-2 border-[#3B0764]/20">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-extrabold text-[#5B21B6]">
                                Escolha a figurinha só para {pessoa.nome} nesta pergunta:
                              </span>
                              {alt.avatarIdOpcional && (
                                <button
                                  type="button"
                                  onClick={() => trocarAvatarAlternativa(alt.id, undefined)}
                                  className="text-xs font-extrabold underline text-[#BE185D] cursor-pointer"
                                >
                                  Voltar ao original
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                              {avatares.map((av) => {
                                const selecionado =
                                  (alt.avatarIdOpcional ?? pessoa.avatarId) === av.id;
                                return (
                                  <button
                                    key={av.id}
                                    type="button"
                                    title={av.nome}
                                    onClick={() => trocarAvatarAlternativa(alt.id, av.id)}
                                    className={`rounded-xl border-2 p-1 flex flex-col items-center cursor-pointer transition ${
                                      selecionado
                                        ? 'border-[#3B0764] bg-[#FFD60A]'
                                        : 'border-transparent bg-[#FFF9EB] hover:border-[#7C3AED]'
                                    }`}
                                  >
                                    <AvatarSticker avatar={av} sizeClass="w-10 h-10" />
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {!validacao.valida && (
              <div
                role="alert"
                className="rounded-xl border-2 border-[#3B0764] bg-[#FFD8EB] p-3 text-sm font-bold text-[#2E0249]"
              >
                <div className="font-extrabold mb-1">Faltam ajustes para salvar:</div>
                <ul className="list-disc pl-5 space-y-0.5">
                  {validacao.erros.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onCancelar}
                className="party-btn bg-white px-4 py-3 text-[#3B0764]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!validacao.valida}
                className="party-btn bg-[#FFD60A] px-5 py-3 text-[#2E0249]"
              >
                <Check className="w-5 h-5" /> Salvar pergunta
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
