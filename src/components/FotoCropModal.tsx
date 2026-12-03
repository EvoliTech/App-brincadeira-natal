import { useEffect, useRef, useState } from 'react';
import { Check, RotateCcw, X, ZoomIn } from 'lucide-react';
import type { AjusteRecorte, ImagemCarregada } from '../utils/imageProcessor';

interface FotoCropModalProps {
  imagem: ImagemCarregada;
  salvando: boolean;
  onSalvar: (ajuste: AjusteRecorte) => void;
  onCancelar: () => void;
}

export function FotoCropModal({
  imagem,
  salvando,
  onSalvar,
  onCancelar,
}: FotoCropModalProps) {
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 280;
    canvas.width = size;
    canvas.height = size;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);

    const ladoBase = Math.min(imagem.largura, imagem.altura);
    const ladoRecorte = ladoBase / Math.max(1, zoom);
    const sobraX = Math.max(0, imagem.largura - ladoRecorte);
    const sobraY = Math.max(0, imagem.altura - ladoRecorte);
    const sx = Math.max(0, Math.min(sobraX, sobraX / 2 + (offsetX * sobraX) / 2));
    const sy = Math.max(0, Math.min(sobraY, sobraY / 2 + (offsetY * sobraY) / 2));

    ctx.drawImage(imagem.canvas, sx, sy, ladoRecorte, ladoRecorte, 0, 0, size, size);
  }, [imagem, zoom, offsetX, offsetY]);

  const precisaMoverX = imagem.largura > imagem.altura || zoom > 1.02;
  const precisaMoverY = imagem.altura > imagem.largura || zoom > 1.02;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-recorte-foto"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2E0249]/70 p-4 backdrop-blur-xs"
    >
      <div className="party-card w-full max-w-md bg-white p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 id="titulo-recorte-foto" className="text-xl font-bold text-[#3B0764]">
            Recortar e ajustar foto
          </h3>
          <button
            type="button"
            onClick={onCancelar}
            aria-label="Fechar recorte"
            className="party-btn bg-[#F3E8FF] px-2.5 py-2 text-[#3B0764]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm font-semibold text-[#5B21B6] mb-4">
          Enquadre o rosto bem no centro para aparecer na revelação da rodada.
        </p>

        <div className="flex justify-center mb-4">
          <div className="rounded-2xl border-4 border-[#3B0764] overflow-hidden shadow-[0_5px_0_#3B0764] bg-[#FFF9EB]">
            <canvas
              ref={canvasRef}
              className="w-56 h-56 sm:w-64 sm:h-64 block"
              aria-label="Prévia do recorte da foto"
            />
          </div>
        </div>

        <div className="space-y-3 mb-5">
          <label className="block">
            <span className="flex items-center justify-between text-sm font-bold text-[#3B0764] mb-1">
              <span className="inline-flex items-center gap-1.5">
                <ZoomIn className="w-4 h-4" /> Zoom
              </span>
              <span>{zoom.toFixed(1)}x</span>
            </span>
            <input
              type="range"
              min={1}
              max={2.6}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-full accent-[#5B21B6]"
            />
          </label>

          {precisaMoverX && (
            <label className="block">
              <span className="flex items-center justify-between text-sm font-bold text-[#3B0764] mb-1">
                <span>Posição horizontal</span>
                <span>{Math.round(offsetX * 100)}%</span>
              </span>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.05}
                value={offsetX}
                onChange={(e) => setOffsetX(Number(e.target.value))}
                className="w-full accent-[#5B21B6]"
              />
            </label>
          )}

          {precisaMoverY && (
            <label className="block">
              <span className="flex items-center justify-between text-sm font-bold text-[#3B0764] mb-1">
                <span>Posição vertical</span>
                <span>{Math.round(offsetY * 100)}%</span>
              </span>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.05}
                value={offsetY}
                onChange={(e) => setOffsetY(Number(e.target.value))}
                className="w-full accent-[#5B21B6]"
              />
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffsetX(0);
              setOffsetY(0);
            }}
            className="party-btn bg-[#FFF3A1] px-3.5 py-2.5 text-sm text-[#3B0764]"
          >
            <RotateCcw className="w-4 h-4" /> Centralizar
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onCancelar}
              disabled={salvando}
              className="party-btn bg-white px-4 py-2.5 text-sm text-[#3B0764]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onSalvar({ zoom, offsetX, offsetY })}
              disabled={salvando}
              className="party-btn bg-[#2EE6D6] px-4 py-2.5 text-sm text-[#2E0249]"
            >
              <Check className="w-4 h-4" /> {salvando ? 'Salvando...' : 'Usar esta foto'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
