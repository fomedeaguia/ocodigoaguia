import { GoldButton } from "@/components/ui/gold-button";
import cover480 from "@/assets/codigo-aguia-cover-480.webp";
import cover720 from "@/assets/codigo-aguia-cover-720.webp";
import cover960 from "@/assets/codigo-aguia-cover-960.webp";
import eagle from "@/assets/eagle-flight-1280.webp";
import { Nav } from "@/components/landing/Nav";
import {
  Shield, Lock, Sparkles, ChevronDown, Check, X, Quote, Play,
} from "lucide-react";
import { useState } from "react";

const parts = [
  {
    title: "Parte I, A Mente da Águia",
    chapters: [
      "1. O Despertar da Águia",
      "2. A Visão da Altitude",
      "3. Os 5 Arquivos Mentais que Bloqueiam a Riqueza",
      "4. A Mentalidade do Empreendedor Digital",
    ],
  },
  {
    title: "Parte II, A Disciplina da Águia",
    chapters: [
      "5. Hábitos de Alta Performance",
      "6. O Poder do Foco Singular",
      "7. Disciplina Financeira: O Fundamento da Riqueza",
      "8. Resiliência: Voando na Tempestade",
    ],
  },
  {
    title: "Parte III, A Riqueza da Águia",
    chapters: [
      "9. Construindo Seu Negócio Digital do Zero",
      "10. Autoridade Digital: Tornando-se Referência",
      "11. Múltiplas Fontes de Renda no Digital",
      "12. O Voo Contínuo: Legado e Liberdade",
    ],
  },
];

const before = [
  "Mentalidade de escassez e medo",
  "Procrastinação e autossabotagem",
  "Falta de direção e propósito",
  "Vida no automático",
  "Foco disperso, energia drenada",
  "Agenda cheia dos outros, resto para você",
];
const after = [
  "Mente organizada para decidir sem negociar consigo",
  "Disciplina no dia comum, mesmo sem vontade",
  "Foco singular na prioridade que importa",
  "Dinheiro tratado com fundamento, sem fantasia",
  "Construção no digital com os pés no chão",
  "Constância para repetir até virar identidade",
];

const quotes = [
  "A águia não voa com a multidão.",
  "O céu não é o limite. É apenas o começo.",
  "Quem domina a mente domina o destino.",
  "Disciplina começa na identidade.",
];

const faqs = [
  { q: "É só mais um ebook de motivação?", a: "Não. Motivação acaba. O Código Águia organiza mente, disciplina e construção no digital em 3 partes, com checklist do dia e plano se, então para aplicar no mesmo dia." },
  { q: "Eu já comprei ebook e não li. Por que esse seria diferente?", a: "Pode acontecer de novo se você só comprar e não usar. Por isso o bônus é ferramenta de uso diário, não enfeite. Você tem 7 dias de garantia para ler, testar o checklist e decidir com calma." },
  { q: "Preciso de muito tempo por dia?", a: "Não. A proposta é caber no dia real. Você lê, marca a decisão do dia, corta um roubo de foco e executa uma ação com hora. Constância vence intensidade que dura dois dias." },
  { q: "Como recebo o acesso?", a: "O acesso digital é liberado após a confirmação do pagamento, pelo e-mail usado na compra. Guarde esse e-mail, porque ele é a sua chave de entrada." },
  { q: "Quais formas de pagamento aceita?", a: "Pix, cartão ou boleto. Pagamento único de R$29,90, sem mensalidade." },
  { q: "E se eu não gostar?", a: "Você tem 7 dias de garantia. Se não fizer sentido para você, peça reembolso dentro do prazo." },
  { q: "Isso promete dinheiro ou resultado rápido?", a: "Não. Não é promessa de dinheiro fácil. É mentalidade e disciplina primeiro, porque sem isso nenhum negócio digital se sustenta. A parte de construção vem depois, com os pés no chão. Resultado depende do que você faz com isso." },
  { q: "Para quem não serve?", a: "Não serve para quem procura promessa de renda rápida, fórmula mágica ou alguém para fazer a sua parte. Aqui não tem milagre. Tem código, repetição e responsabilidade." },
];

function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      onClick={() => setOpen(!open)}
      className="w-full text-left border border-border/60 rounded-lg p-6 bg-card/40 hover:border-gold/40 transition group"
    >
      <div className="flex items-center justify-between gap-4">
        <span className="font-display text-lg text-foreground group-hover:text-gold transition">{q}</span>
        <ChevronDown className={`w-5 h-5 text-gold shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </div>
      {open && <p className="mt-4 text-muted-foreground leading-relaxed">{a}</p>}
    </button>
  );
}

export function CodigoAguiaLanding() {
  const [videoStarted, setVideoStarted] = useState(false);
  return (
    <div id="top" className="min-h-screen bg-background text-foreground overflow-x-hidden">
      <Nav />

      {/* HERO */}
      <header className="relative pt-24 pb-16 lg:pt-36 lg:pb-24 overflow-hidden noise">
        <div className="absolute inset-0 bg-radial-gold opacity-60" />
        <div
          className="absolute inset-0 opacity-20 bg-cover bg-center"
          style={{ backgroundImage: `url(${eagle})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/60 to-background" />

        <div className="relative max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-12 items-center">
          <div className="animate-fade-up text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-gold/30 bg-gold/5 mb-8">
              <Sparkles className="w-3.5 h-3.5 text-gold" />
              <span className="text-[10px] tracking-[0.3em] text-gold uppercase">Mente · Disciplina · Construção no digital</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl leading-[1.05] mb-5">
              Você acorda decidido.{" "}
              <span className="shimmer-gold">Às 9h, já negociou consigo três vezes.</span>
            </h1>
            <p className="text-lg lg:text-xl text-muted-foreground max-w-xl mx-auto lg:mx-0 mb-6 leading-relaxed">
              O Código Águia é o caminho em 3 partes para sair do piloto automático: mente, disciplina e construção no digital. Sem promessa de renda rápida. Com decisão, foco e execução para parar de negociar consigo e começar a construir.
              <span className="text-gold"> 153 páginas, 12 capítulos em 3 partes, mente, disciplina e riqueza no digital, acesso digital imediato, checklist do dia e plano se, então. R$29,90, pagamento único. Pix, cartão ou boleto. Garantia de 7 dias.</span>
            </p>
            <p className="mb-5 text-base text-foreground/90">
              Pagamento único. Pix, cartão ou boleto. Preço final <span className="font-display text-3xl text-gold-gradient align-middle">R$29,90</span> à vista
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
              <a href="https://pay.kiwify.com.br/XsiB7uJ" target="_blank" rel="noopener noreferrer">
                <GoldButton size="lg">Quero parar de negociar comigo</GoldButton>
              </a>
            </div>
            <p className="mt-4 text-xs tracking-widest text-muted-foreground uppercase">
              R$29,90, pagamento único. Pix, cartão ou boleto. Você tem 7 dias de garantia para ler e decidir com calma
            </p>
          </div>

          <div className="relative flex justify-center">
            <div className="absolute -inset-10 bg-radial-gold blur-3xl opacity-70" />
            <img
              src={cover720} srcSet={`${cover480} 480w, ${cover720} 720w, ${cover960} 960w`} sizes="(max-width: 640px) 90vw, 520px" fetchPriority="high" decoding="async"
              alt="Capa do eBook O Código Águia"
              width={520}
              height={780}
              className="relative w-[280px] sm:w-[340px] lg:w-[420px] rounded-md shadow-deep animate-float ring-gold"
              style={{ transform: "rotate(-4deg)" }}
            />
          </div>
        </div>
      </header>

      {/* VÍDEO DE VENDAS */}
      <section className="relative py-16 lg:py-24 border-t border-border/40">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <p className="text-xs tracking-[0.4em] text-gold uppercase mb-4">Antes de decidir</p>
          <h2 className="font-display text-3xl sm:text-4xl leading-tight mb-8">
            Veja o que é o <span className="text-gold-gradient">Código Águia</span>
          </h2>
          <div className="relative w-full overflow-hidden rounded-lg border border-border/60 shadow-deep" style={{ aspectRatio: "16 / 9" }}>
            {videoStarted ? (
  <iframe
    src="https://www.youtube-nocookie.com/embed/yMt2ycMRAQE?rel=0&autoplay=1"
    title="Video de apresentacao de O Codigo Aguia"
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
    allowFullScreen
    className="absolute inset-0 h-full w-full"
  />
) : (
  <button type="button" onClick={() => setVideoStarted(true)} aria-label="Assistir ao video de apresentacao" className="group absolute inset-0 h-full w-full cursor-pointer">
    <img src="https://i.ytimg.com/vi/yMt2ycMRAQE/hqdefault.jpg" alt="" width={480} height={360} loading="lazy" decoding="async" className="h-full w-full object-cover" />
    <span className="absolute inset-0 flex items-center justify-center bg-black/35 transition group-hover:bg-black/25">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gold text-black shadow-lg">
        <Play className="h-7 w-7 fill-current" />
      </span>
    </span>
  </button>
)}
          </div>
          <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
            <a href="https://pay.kiwify.com.br/XsiB7uJ" target="_blank" rel="noopener noreferrer">
              <GoldButton size="lg">Quero parar de negociar comigo</GoldButton>
            </a>
          </div>
          <p className="mt-4 text-xs tracking-widest text-muted-foreground uppercase">
            R$29,90, pagamento único. Pix, cartão ou boleto. Você tem 7 dias de garantia para ler e decidir com calma
          </p>
        </div>
      </section>

      {/* REFLEXÃO */}
      <section className="relative py-24 lg:py-36 border-t border-border/40">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <p className="text-xs tracking-[0.4em] text-gold uppercase mb-6">O problema</p>
          <h2 className="font-display text-3xl sm:text-5xl leading-tight mb-12">
            Você não está parado por falta de informação. <br />
            <span className="text-gold-gradient">Você negocia na hora de executar.</span>
          </h2>
          <div className="grid sm:grid-cols-3 gap-6 text-left">
            {[
              "Você sabe que precisa treinar, trabalhar, estudar e organizar o dinheiro.",
              "Na hora de executar, você negocia, adia e promete amanhã.",
              "Termina o dia com a sensação de que andou sem sair do lugar.",
            ].map((t, i) => (
              <div key={i} className="border border-border/60 rounded-lg p-6 bg-card/30">
                <Quote className="w-5 h-5 text-gold mb-3" />
                <p className="text-muted-foreground leading-relaxed">{t}</p>
              </div>
            ))}
          </div>
          <p className="mt-16 font-display text-2xl sm:text-3xl text-foreground/90">
            Motivação não resolve isso. Ela dura pouco. <span className="text-gold">Código fica.</span>
          </p>
        </div>
      </section>

      {/* APRESENTAÇÃO DO EBOOK */}
      <section className="relative py-24 lg:py-32 bg-gradient-dark border-y border-border/40">
        <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-16 items-center">
          <div className="relative flex justify-center order-2 lg:order-1">
            <div className="absolute -inset-8 bg-radial-gold blur-3xl opacity-60" />
            <img
              src={cover480} srcSet={`${cover480} 480w, ${cover720} 720w, ${cover960} 960w`} sizes="(max-width: 640px) 90vw, 384px" loading="lazy" decoding="async"
              alt="O Código Águia"
              className="relative w-[260px] sm:w-[340px] rounded-md shadow-deep ring-gold"
            />
          </div>
          <div className="order-1 lg:order-2">
            <p className="text-xs tracking-[0.4em] text-gold uppercase mb-4">O que é</p>
            <h2 className="font-display text-3xl sm:text-5xl mb-6 leading-tight">
              Motivação acaba. <span className="text-gold-gradient">Código fica</span>.
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-6 text-lg">
              Decisão. Foco. Execução. Decisão é o que você para de negociar consigo mesmo. Foco é o que sai da rotina para a prioridade caber. Execução é o que você faz hoje, mesmo sem vontade.
              Não é promessa de dinheiro fácil. É mentalidade e disciplina primeiro, porque sem isso nenhum negócio digital se sustenta. A parte de construção vem depois, com os pés no chão.
              
            </p>
            <ul className="space-y-3">
              {[
                "Decisão: o que você para de negociar consigo mesmo",
                "Foco: o que sai da rotina para a prioridade caber",
                "Execução: o que você faz hoje, mesmo sem vontade",
                "153 páginas, 12 capítulos em 3 partes: mente, disciplina e riqueza no digital",
              ].map((it) => (
                <li key={it} className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-gold mt-0.5 shrink-0" />
                  <span className="text-foreground/90">{it}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* O QUE VOCÊ VAI APRENDER */}
      <section id="pilares" className="relative py-24 lg:py-32">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <p className="text-xs tracking-[0.4em] text-gold uppercase mb-4">Índice real</p>
            <h2 className="font-display text-3xl sm:text-5xl">
              12 capítulos em <span className="text-gold-gradient">3 partes</span>
            </h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {parts.map((part) => (
              <div
                key={part.title}
                className="border border-border/60 rounded-xl p-8 bg-card/40 hover:border-gold/50 transition"
              >
                <h3 className="font-display text-xl mb-5 text-gold-gradient">{part.title}</h3>
                <ul className="space-y-3">
                  {part.chapters.map((chapter) => (
                    <li key={chapter} className="flex items-start gap-3">
                      <Check className="w-5 h-5 text-gold mt-0.5 shrink-0" />
                      <span className="text-foreground/90">{chapter}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-10 text-center text-muted-foreground leading-relaxed">
            Mais checklist do dia em 1 página, plano se, então preenchível e garantia de 7 dias.
          </p>
        </div>
      </section>

      {/* ANTES E DEPOIS */}
      <section className="relative py-24 lg:py-32 bg-gradient-dark border-y border-border/40">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-16">
            <p className="text-xs tracking-[0.4em] text-gold uppercase mb-4">A transformação</p>
            <h2 className="font-display text-3xl sm:text-5xl">
              Duas vidas. <span className="text-gold-gradient">Uma decisão.</span>
            </h2>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="border border-destructive/30 rounded-xl p-8 bg-destructive/5">
              <p className="text-xs tracking-[0.3em] text-destructive uppercase mb-6">Antes</p>
              <ul className="space-y-4">
                {before.map((b) => (
                  <li key={b} className="flex items-start gap-3">
                    <X className="w-5 h-5 text-destructive mt-0.5 shrink-0" />
                    <span className="text-muted-foreground">{b}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="border border-gold/40 rounded-xl p-8 bg-gold/5 glow-gold">
              <p className="text-xs tracking-[0.3em] text-gold uppercase mb-6">Depois do Código Águia</p>
              <ul className="space-y-4">
                {after.map((a) => (
                  <li key={a} className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-gold mt-0.5 shrink-0" />
                    <span className="text-foreground/90">{a}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FRASES DE IMPACTO */}
      <section className="relative py-24 lg:py-36 overflow-hidden">
        <div className="absolute inset-0 bg-radial-gold opacity-40" />
        <div className="relative max-w-5xl mx-auto px-6 space-y-16">
          {quotes.map((q, i) => (
            <p
              key={i}
              className="font-display text-3xl sm:text-5xl lg:text-6xl leading-tight text-center"
              style={{ textAlign: i % 2 === 0 ? "left" : "right" }}
            >
              <span className={i % 2 === 0 ? "text-gold-gradient" : "text-foreground"}>"{q}"</span>
            </p>
          ))}
        </div>
      </section>

      {/* AUTOR */}
      <section className="relative py-24 lg:py-32 bg-gradient-dark border-y border-border/40">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <div>
            <p className="text-xs tracking-[0.4em] text-gold uppercase mb-4">Sobre o autor</p>
            <h2 className="font-display text-3xl sm:text-4xl mb-6">
              Para quem decidiu <span className="text-gold-gradient">parar de ser média.</span>
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-4 text-lg">
              Escreve sobre mentalidade, disciplina e execução. Criou
              O Código Águia em 3 partes, mente, disciplina e riqueza no
              digital, para quem quer sair do piloto automático sem promessa
              de dinheiro fácil.
            </p>
            <p className="text-foreground/90 italic max-w-2xl mx-auto">
              "É para você se você sabe o que precisa fazer, mas negocia
              consigo na hora de executar. Não é para quem procura fórmula
              mágica."
            </p>
          </div>
        </div>
      </section>

      {/* PROVA */}
      <section id="prova" className="relative overflow-hidden border-y border-border bg-gradient-dark py-20 lg:py-28">
        <div className="absolute inset-0 bg-radial-gold opacity-40" />
        <div className="relative mx-auto max-w-6xl px-6">
          <p className="mb-5 text-center text-xs font-semibold uppercase tracking-[0.4em] text-gold">
            Prova, não promessa
          </p>
          <h2 className="mx-auto max-w-4xl text-center font-display text-4xl leading-tight sm:text-5xl lg:text-6xl">
            Você não é burro.{" "}
            <span className="text-gold-gradient">Você está sem código.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-3xl text-center text-lg leading-relaxed text-muted-foreground sm:text-xl">
            A ciência não promete milagre. Ela mostra onde a vida trava: autodisciplina fraca, meta vaga, plano aberto e hábito que nunca repetiu tempo suficiente.
          </p>

          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-6">
            {[
              {
                numero: "Mais que QI",
                texto: "Autodisciplina previu desempenho mais que QI em estudo longitudinal com adolescentes.",
                fonte: "Fonte: Duckworth e Seligman, 2005.",
              },
              {
                numero: "1.037 pessoas até os 32 anos",
                texto: "Autocontrole apareceu ligado a saúde, dinheiro e escolhas. E podia melhorar com o tempo.",
                fonte: "Fonte: Moffitt e equipe, PNAS, 2011.",
              },
              {
                numero: "94 testes, 8.461 pessoas",
                texto: "Plano se, então aumentou a chance de executar. Decidir antes vence negociar na hora.",
                fonte: "Fonte: Gollwitzer e Sheeran, 2006.",
              },
              {
                numero: "90% dos estudos",
                texto: "Meta específica e desafiadora venceu a ordem vaga de fazer o melhor.",
                fonte: "Fonte: Locke e Latham, definição de metas.",
              },
              {
                numero: "66 dias em média",
                texto: "Hábito não nasce em três semanas para todo mundo. Repetição no mesmo contexto constrói automaticidade.",
                fonte: "Fonte: Lally e equipe, 2010.",
              },
            ].map((item, i) => (
              <article
                key={item.numero}
                className={
                  "rounded-3xl border border-gold/30 bg-card/70 p-6 shadow-[0_0_40px_rgba(0,0,0,0.25)] sm:p-8 " +
                  (i < 3 ? "lg:col-span-2" : "lg:col-span-3") +
                  (i === 4 ? " md:col-span-2" : "")
                }
              >
                <p className="pb-1 font-display text-4xl leading-[1.05] text-gold-gradient sm:text-5xl">
                  {item.numero}
                </p>
                <p className="mt-4 text-base leading-relaxed text-foreground/90 sm:text-lg">
                  {item.texto}
                </p>
                <p className="mt-5 text-xs uppercase tracking-[0.18em] text-muted-foreground/70">
                  {item.fonte}
                </p>
              </article>
            ))}
          </div>

          <div className="mx-auto mt-12 max-w-3xl text-center">
            <p className="text-lg leading-relaxed text-muted-foreground sm:text-xl">
              O Código Águia junta essas peças num caminho simples: decidir o que não se negocia, cortar o que rouba foco e executar hoje, mesmo sem vontade.
            </p>
            <p className="mt-4 font-display text-2xl leading-snug text-foreground sm:text-3xl">
              Mente primeiro. Disciplina no dia comum. Construção no digital depois, com os pés no chão.
            </p>
            <a href="https://pay.kiwify.com.br/XsiB7uJ" target="_blank" rel="noopener noreferrer" className="mt-8 block sm:inline-flex">
              <GoldButton size="lg" className="w-full px-10 py-7 text-base font-bold uppercase tracking-wider sm:w-auto sm:text-lg">
                Quero parar de negociar comigo
              </GoldButton>
            </a>
            <p className="mt-4 text-sm text-muted-foreground">
              R$29,90, pagamento único. Pix, cartão ou boleto. Garantia de 7 dias.
            </p>
          </div>
        </div>
      </section>

      {/* OFERTA */}
      <section id="oferta" className="relative py-24 lg:py-32 overflow-hidden">
        <div className="absolute inset-0 bg-radial-gold opacity-50" />
        <div className="relative max-w-5xl mx-auto px-6">
          <div className="text-center mb-12">
            <p className="text-xs tracking-[0.4em] text-gold uppercase mb-4">Sua decisão</p>
            <h2 className="font-display text-4xl sm:text-6xl">
              Acesso ao <span className="text-gold-gradient">Código Águia</span>
            </h2>
          </div>

          <div className="relative border border-gold/40 rounded-2xl bg-card/70 backdrop-blur p-8 sm:p-12 shadow-deep glow-gold">
            <div className="grid md:grid-cols-[260px_1fr] gap-10 items-center">
              <img src={cover480} srcSet={`${cover480} 480w, ${cover720} 720w, ${cover960} 960w`} sizes="(max-width: 640px) 90vw, 384px" loading="lazy" decoding="async" alt="" className="w-full max-w-[240px] mx-auto rounded-md shadow-deep ring-gold" />
              <div>
                <p className="text-xs tracking-widest text-muted-foreground uppercase mb-3">
                  Mente, disciplina e riqueza no digital, sem promessa de dinheiro fácil
                </p>
                <h3 className="font-display text-2xl sm:text-3xl mb-4">
                  Ebook O Código Águia
                </h3>
                <ul className="space-y-2 mb-8">
                  {[
                    "Ebook O Código Águia, 153 páginas", "12 capítulos em 3 partes: mente, disciplina e riqueza no digital",
                    "Parte I, A Mente da Águia. Parte II, A Disciplina da Águia. Parte III, A Riqueza da Águia",
                    "Checklist do dia em 1 página e plano se, então preenchível",
                    "Acesso digital imediato após a confirmação do pagamento",
                    "Pagamento único de R$29,90", "Pix, cartão ou boleto", "Garantia de 7 dias",
                  ].map((b) => (
                    <li key={b} className="flex items-center gap-2 text-foreground/90">
                      <Check className="w-4 h-4 text-gold" /> {b}
                    </li>
                  ))}
                </ul>

                <div className="flex items-baseline gap-3 mb-2">
                  <span className="text-muted-foreground">Pagamento único. Pix, cartão ou boleto. Preço final</span>
                </div>
                <div className="flex items-baseline gap-2 mb-6">
                  <span className="text-gold text-2xl">R$</span>
                  <span className="font-display text-6xl text-gold-gradient">29</span>
                  <span className="text-muted-foreground">,90 à vista</span>
                </div>

                <a href="https://pay.kiwify.com.br/XsiB7uJ" target="_blank" rel="noopener noreferrer" className="block">
                  <GoldButton size="lg" className="w-full">
                    Quero parar de negociar comigo
                  </GoldButton>
                </a>
                <div className="mt-4 flex flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
                  <span>Bônus de uso incluído. Checklist do dia: uma página para marcar decisão, corte de foco e execução com hora. Plano se, então: você escreve antes a resposta para a hora da fuga. Não é enfeite. É a parte que transforma leitura em ação no mesmo dia.</span><span>R$29,90, pagamento único. Pix, cartão ou boleto. Garantia de 7 dias.</span><span>Leia por 7 dias. Se não fizer sentido para você, peça reembolso dentro do prazo.</span><span className="flex items-center gap-1"><Lock className="w-3 h-3" /> Compra 100% segura</span>
                  <span className="flex items-center gap-1"><Shield className="w-3 h-3" /> Garantia de 7 dias</span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-center mt-10 font-display text-xl sm:text-2xl text-foreground/80">
            Amanhã pode começar igual: você acorda decidido, negocia consigo três vezes antes das 9h e perde a hora livre no celular. <span className="text-gold">O custo não é só R$29,90. É mais um ano repetindo o mesmo dia com nome diferente.</span>
          </p>
        </div>
      </section>

      {/* GARANTIA */}
      <section className="relative py-20 border-y border-border/40">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <div className="inline-flex w-24 h-24 rounded-full bg-gradient-gold items-center justify-center mb-6 shadow-gold">
            <Shield className="w-12 h-12 text-ink" />
          </div>
          <h2 className="font-display text-3xl sm:text-4xl mb-4">
            Garantia incondicional de <span className="text-gold-gradient">7 dias</span>
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            Leia por 7 dias. Use o checklist. Monte seu plano se, então.
            Se não fizer sentido para você, peça reembolso dentro do prazo.
            R$29,90, pagamento único. Pix, cartão ou boleto.
          </p>
          <a href="https://pay.kiwify.com.br/XsiB7uJ" target="_blank" rel="noopener noreferrer" className="inline-block mt-8">
            <GoldButton size="lg">Quero parar de negociar comigo</GoldButton>
          </a>
          <p className="mt-4 text-xs tracking-widest text-muted-foreground uppercase">
            Garantia de 7 dias · Pix, cartão ou boleto
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="relative py-24 lg:py-32">
        <div className="max-w-3xl mx-auto px-6">
          <div className="text-center mb-12">
            <p className="text-xs tracking-[0.4em] text-gold uppercase mb-4">Perguntas frequentes</p>
            <h2 className="font-display text-3xl sm:text-5xl">Ainda em dúvida?</h2>
          </div>
          <div className="space-y-4">
            {faqs.map((f) => (
              <FAQItem key={f.q} q={f.q} a={f.a} />
            ))}
          </div>
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="relative py-32 overflow-hidden border-t border-border/40">
        <div
          className="absolute inset-0 opacity-25 bg-cover bg-center"
          style={{ backgroundImage: `url(${eagle})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background via-background/70 to-background" />
        <div className="relative max-w-4xl mx-auto px-6 text-center">
          <h2 className="font-display text-4xl sm:text-6xl lg:text-7xl leading-[1.05] mb-8">
            Você acorda decidido.<br />
            <span className="text-gold-gradient">Às 9h, já negociou consigo três vezes.</span>
          </h2>
          <p className="text-xl text-muted-foreground mb-12">
            Mente, disciplina e construção no digital. Sem promessa de renda rápida.
          </p>
          <a href="https://pay.kiwify.com.br/XsiB7uJ" target="_blank" rel="noopener noreferrer">
            <GoldButton size="lg" className="text-base px-12 py-6">
              Quero parar de negociar comigo
            </GoldButton>
          </a>
          <p className="mt-10 text-xs tracking-[0.4em] text-muted-foreground uppercase">
            Decisão · Foco · Execução
          </p>
        </div>
      </section>

      <footer className="border-t border-border/40 py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row justify-between gap-4 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} O Código Águia. Todos os direitos reservados.</span>
          <span>Mente · Disciplina · Construção no digital</span>
        </div>
      </footer>
    </div>
  );
}
