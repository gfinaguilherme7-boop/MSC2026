import { ArrowRight, Download, ScanBarcode, ShieldCheck } from 'lucide-react';
import type { AssetRecord } from '../types';
import { AssetTagCard } from './AssetTagModal';

interface PublicSiteViewProps {
  onOpenLogin: (scope: 'user' | 'ti') => void;
}

const SAMPLE_TAG_ASSET: AssetRecord = {
  id: 'sample-tag',
  code: 'MSC-AUD-0001',
  institutionCode: 'MSC',
  category: 'Áudio e Vídeo',
  designation: 'Modelo oficial de etiqueta patrimonial',
  brandModel: '',
  serialNumber: '',
  acquisitionDate: '',
  valueKz: 0,
  location: 'Sede MSC',
  responsible: 'Departamento de Património',
  status: 'Operacional',
  notes: '',
  createdAt: '',
  createdBy: '',
  updatedAt: '',
  updatedBy: '',
};

const CAPABILITIES = [
  {
    num: '01',
    title: 'Registo estruturado de bens',
    body: 'Cada bem é registado com sigla da instituição (MSC), categoria, designação, marca/modelo, n.º de série, data de aquisição, valor em Kz, localização, responsável e estado.',
  },
  {
    num: '02',
    title: 'Códigos e etiquetas oficiais',
    body: 'O sistema gera códigos patrimoniais sequenciais únicos por categoria (ex.: MSC-INF-0001) e emite etiquetas no modelo oficial prontas para imprimir ou baixar em PNG.',
  },
  {
    num: '03',
    title: 'Leitura rápida por código de barras',
    body: 'Ao ler o código de barras com câmara, leitor USB/Bluetooth ou consulta manual, a plataforma apresenta imediatamente a ficha completa do bem patrimonial.',
  },
  {
    num: '04',
    title: 'Credenciais geridas pelo T.I.',
    body: 'O acesso é atribuído exclusivamente pelo departamento de T.I., com criação de utilizadores, perfis diferenciados, redefinição de senhas e tratamento de pedidos de recuperação.',
  },
];

export function PublicSiteView({ onOpenLogin }: PublicSiteViewProps) {
  return (
    <div className="min-h-screen flex flex-col bg-white text-msc-ink">
      {/* Clean 3-zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-msc-border">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#inicio"
            className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-msc-navy whitespace-nowrap shrink-0"
          >
            <img
              src="/assets/aistudio/logo-iasd-preto__2__afde1eee.webp"
              alt="Igreja Adventista do Sétimo Dia"
              referrerPolicy="no-referrer"
              className="w-9 h-9 object-contain shrink-0"
            />
            <span>MSC Património</span>
          </a>

          <nav
            aria-label="Navegação do site"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-msc-muted"
          >
            <a href="#inicio" className="hover:text-msc-navy transition-colors whitespace-nowrap shrink-0">
              Início
            </a>
            <a href="#funcionalidades" className="hover:text-msc-navy transition-colors whitespace-nowrap shrink-0">
              Funcionalidades
            </a>
            <a href="#etiquetas" className="hover:text-msc-navy transition-colors whitespace-nowrap shrink-0">
              Etiquetas
            </a>
            <a href="#acesso-ti" className="hover:text-msc-navy transition-colors whitespace-nowrap shrink-0">
              Acesso T.I.
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onOpenLogin('user')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Entrar</span>
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split */}
        <section id="inicio" className="bg-white border-b border-msc-border">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-[0.06em] uppercase text-msc-indigo">
                Igreja Adventista do Sétimo Dia · Missão Sul de Luanda e Cabinda
              </p>
              <h1
                className="mt-3 font-bold tracking-tight text-msc-ink leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                Registo de Património da Missão
              </h1>
              <p className="mt-5 text-[15px] sm:text-base text-msc-muted leading-relaxed max-w-[54ch]">
                Portal institucional para inventário, identificação por código de barras, emissão de
                etiquetas oficiais e controlo de acessos gerido pelo departamento de T.I.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => onOpenLogin('user')}
                  className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-msc-navy hover:bg-msc-indigo rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Aceder ao sistema</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLogin('ti')}
                  className="inline-flex items-center gap-2 text-sm font-medium text-msc-navy hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Administrador T.I.</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] sm:min-h-[360px] bg-msc-canvas rounded-sm overflow-hidden border border-msc-border">
                <img
                  src="/src/assets/images/msc_headquarters_hero_1798017439169.jpg"
                  alt="Sede institucional em ambiente diurno luminoso"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Factual 4-column institutional strip */}
          <div className="border-t border-msc-border bg-[#fafbfe]">
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-msc-border">
              <div className="py-5 pr-6">
                <p className="text-xs text-msc-muted">Instituição</p>
                <p className="mt-1 text-sm font-semibold text-msc-ink">
                  Igreja Adventista do Sétimo Dia
                </p>
              </div>
              <div className="py-5 pl-6 lg:pl-6 pr-6">
                <p className="text-xs text-msc-muted">Jurisdição</p>
                <p className="mt-1 text-sm font-semibold text-msc-ink">
                  Missão Sul de Luanda e Cabinda
                </p>
              </div>
              <div className="py-5 pr-6 lg:pl-6">
                <p className="text-xs text-msc-muted">Sigla patrimonial</p>
                <p className="mt-1 font-mono text-sm font-semibold text-msc-navy">MSC</p>
              </div>
              <div className="py-5 pl-6">
                <p className="text-xs text-msc-muted">Moeda de registo</p>
                <p className="mt-1 font-mono text-sm font-semibold text-msc-ink">Kwanza (Kz)</p>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Section */}
        <section id="funcionalidades" className="bg-msc-canvas border-b border-msc-border">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-7 space-y-8">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-msc-ink">
                  Controlo rigoroso de cada bem
                </h2>
                <p className="mt-2.5 text-sm sm:text-[15px] text-msc-muted max-w-[60ch] leading-relaxed">
                  Concebido para os departamentos, secretarias e equipas técnicas da Missão Sul de
                  Luanda e Cabinda.
                </p>
              </div>

              <div className="divide-y divide-msc-border border-y border-msc-border">
                {CAPABILITIES.map((item) => (
                  <div key={item.num} className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <span className="sm:col-span-1 font-mono text-sm font-semibold text-msc-indigo tabular-nums">
                      {item.num}.
                    </span>
                    <div className="sm:col-span-11">
                      <h3 className="text-base font-semibold text-msc-ink">{item.title}</h3>
                      <p className="mt-1.5 text-sm text-msc-muted leading-relaxed">{item.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="bg-white border border-msc-border rounded-sm overflow-hidden">
                <img
                  src="/src/assets/images/inventory_desk_editorial_1798017440216.jpg"
                  alt="Mesa de escritório organizada com computador portátil, caderno de inventário e etiquetas de código de barras"
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[4/3] object-cover"
                />
                <div className="p-6 border-t border-msc-border">
                  <h3 className="text-sm font-semibold text-msc-ink">
                    Campos contemplados no registo
                  </h3>
                  <p className="mt-2 text-xs text-msc-muted leading-relaxed">
                    Sigla da instituição (MSC) · Categoria (Informática, Mobiliário, Áudio e Vídeo,
                    Eletrónica, Viaturas, Escritório, Climatização) · Designação · Marca / modelo ·
                    N.º de série · Data de aquisição · Valor (Kz) · Localização · Responsável ·
                    Estado.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Official Label Showcase */}
        <section id="etiquetas" className="bg-white border-b border-msc-border">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-msc-muted mb-3">
                Modelo oficial de identificação física
              </p>
              <AssetTagCard asset={SAMPLE_TAG_ASSET} />
            </div>

            <div className="lg:col-span-7 space-y-5">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-msc-ink">
                Etiquetas oficiais com código de barras
              </h2>
              <p className="text-sm sm:text-[15px] text-msc-muted leading-relaxed max-w-[60ch]">
                Cada etiqueta apresenta o emblema oficial da Igreja Adventista do Sétimo Dia —
                Missão Sul de Luanda e Cabinda, o código único do património e o respetivo código
                de barras legível por leitor ou câmara.
              </p>

              <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-msc-border">
                <div className="flex items-start gap-3">
                  <Download className="w-5 h-5 text-msc-navy shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-msc-ink">Baixar em imagem PNG</h3>
                    <p className="mt-1 text-xs text-msc-muted leading-relaxed">
                      Descarregue etiquetas individuais em alta resolução ou imprima folhas em lote
                      por categoria ou localização.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <ScanBarcode className="w-5 h-5 text-msc-navy shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-msc-ink">Consulta por leitura</h3>
                    <p className="mt-1 text-xs text-msc-muted leading-relaxed">
                      Ao escanear o código de barras com sessão iniciada, o sistema apresenta logo
                      todos os dados do bem correspondente.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Protected Table Structure Preview */}
        <section aria-label="Estrutura de bens registados" className="bg-msc-canvas border-b border-msc-border">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-msc-ink">
                  Bens registados
                </h2>
                <p className="mt-1 text-xs text-msc-muted">
                  A lista real de inventário é reservada a utilizadores autenticados.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenLogin('user')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-msc-navy hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Iniciar sessão para consultar ou registar</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="bg-white border border-msc-border rounded-sm overflow-x-auto">
              <table className="w-full min-w-[680px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-msc-border text-xs font-medium text-msc-muted bg-[#fafbfe]">
                    <th className="py-3 px-4 whitespace-nowrap">Código</th>
                    <th className="py-3 px-4">Designação</th>
                    <th className="py-3 px-4">Localização</th>
                    <th className="py-3 px-4">Responsável</th>
                    <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Etiqueta</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-sm text-msc-muted">
                      Inicie sessão com as credenciais fornecidas pelo T.I. para consultar os bens
                      registados ou registar o primeiro bem.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Dual Access Section */}
        <section id="acesso-ti" className="bg-white">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-msc-border">
            <div className="pb-8 md:pb-0 md:pr-10">
              <h2 className="text-xl font-bold text-msc-ink">Acesso de utilizadores</h2>
              <p className="mt-2 text-sm text-msc-muted leading-relaxed max-w-[46ch]">
                Para gestores de património e colaboradores com credenciais atribuídas pelo
                departamento de T.I.
              </p>
              <button
                type="button"
                onClick={() => onOpenLogin('user')}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-msc-navy hover:bg-msc-indigo rounded-sm transition-colors cursor-pointer"
              >
                <span>Entrar no sistema</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="pt-8 md:pt-0 md:pl-10">
              <h2 className="text-xl font-bold text-msc-ink">Departamento de T.I.</h2>
              <p className="mt-2 text-sm text-msc-muted leading-relaxed max-w-[46ch]">
                Área administrativa para criar utilizadores, emitir palavras-passe temporárias,
                gerir perfis e responder a pedidos de recuperação.
              </p>
              <button
                type="button"
                onClick={() => onOpenLogin('ti')}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-msc-navy bg-white border border-msc-navy hover:bg-msc-canvas rounded-sm transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Acesso Administrador T.I.</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="border-t border-msc-border bg-[#fafbfe] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-msc-muted">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/logo-iasd-preto__2__afde1eee.webp"
              alt="Igreja Adventista do Sétimo Dia"
              referrerPolicy="no-referrer"
              className="w-6 h-6 object-contain"
            />
            <span>Igreja Adventista do Sétimo Dia · Missão Sul de Luanda e Cabinda</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#funcionalidades" className="hover:text-msc-navy transition-colors">
              Funcionalidades
            </a>
            <a href="#etiquetas" className="hover:text-msc-navy transition-colors">
              Etiquetas
            </a>
            <button
              type="button"
              onClick={() => onOpenLogin('ti')}
              className="hover:text-msc-navy transition-colors cursor-pointer"
            >
              Acesso T.I.
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
