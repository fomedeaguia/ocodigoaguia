import os, json, urllib.request, urllib.error, urllib.parse, sys, random, re, unicodedata, math
from datetime import datetime, timezone, timedelta

now = datetime.now(timezone.utc)
today = now.strftime("%Y-%m-%d")
hour = now.hour

# Trava: maximo 1 post por dia (America/Belem). Os crons de 08:00, 14:00 e
# 20:00 BRT sao tentativas do mesmo dia: se ja existe post com a data de
# hoje no blog, encerra sem gerar outro. So gera se ainda nao saiu nenhum.
brt_today = (now - timedelta(hours=3)).strftime("%Y-%m-%d")
try:
    with open("src/data/blog.ts", encoding="utf-8") as _f:
        _blog_ts = _f.read()
except FileNotFoundError:
    _blog_ts = ""
if f'date: "{brt_today}"' in _blog_ts:
    print(f"Ja existe post publicado em {brt_today} (America/Belem). Nada a gerar.")
    sys.exit(0)
api_key = os.environ["OPENROUTER_API_KEY"]
unsplash_key = os.environ["UNSPLASH_ACCESS_KEY"]
timestamp = now.strftime("%Y-%m-%d-%H")

BLOG_TS_PATH = "src/data/blog.ts"
SITEMAP_PATH = "public/sitemap.xml"
BASE_URL = "https://ocodigoaguia.com.br"

MAX_GENERATION_ATTEMPTS = 15   # Loop 1, falha na geração da API
MAX_AUDIT_ATTEMPTS      = 15   # Loop 2, reprovação na auditoria

# openrouter/free rotaciona automaticamente entre todos os modelos gratuitos
# disponiveis no momento da chamada. IDs com :free confirmados em set/2026.
MODELS = [
    "openrouter/free",
    "nvidia/llama-3.3-nemotron-super-49b-v1:free",
    "qwen/qwen3-8b:free",
    "google/gemma-3-27b-it:free",
    "meta-llama/llama-3.3-70b-instruct:free",
    "nousresearch/hermes-3-llama-3.1-405b:free",
]


def slugify(text):
    text = unicodedata.normalize("NFD", text)
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s-]", "", text)
    text = re.sub(r"[\s-]+", "-", text).strip("-")
    text = text.replace("agua", "aguia")  # SEO: slug nunca com agua no lugar de aguia
    if len(text) > 70:  # corta na última palavra inteira, nunca no meio
        text = text[:70].rsplit("-", 1)[0]
    return text.strip("-")


# INICIO TRAVA ANTI REPETICAO
# Nova regra anti repeticao, ordem do Fome em 02/jan/2027.
# O bloco antigo de venda "O Ponto de Partida Está Aqui" saiu do codigo e
# nunca entra no conteudo: a oferta vive no template do artigo, bloco no
# meio e bloco forte no final. A auditoria reprova esse bloco e qualquer
# chamada comercial no corpo.
# A trava le titulos, categoria, tags, slug e corpo dos artigos
# existentes de src/data/blog.ts, incluindo os redirecionados, que
# continuam na fonte. Post novo entra no topo de staticPosts, entao a
# ordem do arquivo e do mais novo para o mais antigo e a janela de
# cota e os 9 primeiros. Brechas fechadas em 02/jan/2027 apos auditoria
# pedida pelo Fome: similaridade de corpo TF-IDF de 0,35 ou mais
# reprova, titulo gemeo mede metade das palavras fortes do titulo
# menor dos dois, plural e sinonimo comum nao disfarcam gemeo, e tema
# saturado conta qualquer mencao ao tema, nao so o tema principal
# classificado.

STOPWORDS_TITULO = {
    "a", "o", "as", "os", "um", "uma", "uns", "umas", "de", "da", "do",
    "das", "dos", "em", "na", "no", "nas", "nos", "para", "por", "com",
    "sem", "que", "e", "ou", "se", "sua", "seu", "suas", "seus", "voce",
    "como", "quando", "onde", "qual", "quais", "quem", "porque", "ja",
    "mais", "muito", "ao", "aos", "ser", "estar", "isso", "essa", "esse",
    "esta", "este", "lhe", "te", "me", "foi", "sao", "era",
}

# Tema novo destes assuntos esta pausado ate os pilares praticos existirem.
TEMAS_PAUSADOS = {"visao", "atencao", "liberdade", "ambiente", "silencio"}

# Dor pratica pesquisavel, focado na dor sempre, ordem do Fome em
# 02/jan/2027: pelo menos 6 de cada 10 artigos novos de dor pratica,
# mirando 10 de 10 enquanto houver tema livre no banco de temas de dor.
# Tema novo fora desta lista nao entra na selecao do gerador.
TEMAS_PRATICOS = {
    "procrastinacao", "constancia", "habito", "rotina_manha",
    "rotina_noite", "rotina", "celular", "sono", "divida",
    "foco_trabalho", "foco_estudos", "treino", "preguica",
    "autossabotagem", "comparacao", "organizacao", "recomeco",
    "limites", "solidao", "ansiedade", "renda_digital",
}

ALIASES_TEMA = {
    "foco_celular": "celular",
    "organizacao_dia": "organizacao",
    "organizacao_semana": "organizacao",
    "divida_dinheiro": "divida",
    "aguia_liberdade": "liberdade",
}

# Ordem importa: tema especifico e pratico antes de tema generico.
# Termos normalizados, sem acento, casados como palavra ou frase inteira.
PALAVRAS_TEMA = {
    # Dor especifica primeiro: tema pratico novo antes de tema generico
    # e antes de tema pausado vizinho. Solidao e silencio produtivo nao
    # caem no cluster antigo de silencio pausado, e comparacao nas redes
    # nao vira tema celular so por citar redes sociais.
    "comparacao": ["comparacao", "comparar", "comparando", "vida dos outros", "sucesso dos outros"],
    "autossabotagem": ["autossabotagem", "auto sabotagem", "se sabotar", "sabotar a si"],
    "preguica": ["preguica", "preguicoso", "falta de vontade", "sem vontade", "sem animo"],
    "ansiedade": ["ansiedade", "ansioso", "mente acelerada", "preocupacao constante", "inquietacao"],
    "limites": ["dizer nao", "aprender a dizer nao", "agradar todo mundo", "agradar os outros", "limites pessoais"],
    "solidao": ["solidao", "silencio produtivo", "ficar sozinho", "tempo sozinho", "sozinho"],
    "renda_digital": ["renda no digital", "renda extra online", "renda extra", "dinheiro online", "trabalhar online", "habilidade digital", "vender online", "negocio online"],
    "treino": ["treino", "treinar", "academia", "musculacao", "exercicio fisico"],
    "foco_estudos": ["foco nos estudos", "estudar", "estudos", "estudo", "prova", "concurso"],
    "foco_trabalho": ["foco no trabalho", "concentracao no trabalho", "produtividade no trabalho", "trabalho profundo"],
    "celular": ["celular", "notificacao", "notificacoes", "redes sociais", "vicio em celular", "tela do celular"],
    "procrastinacao": ["procrastinacao", "procrastinar", "adiando", "adiar", "deixar para depois"],
    "divida": ["divida", "dividas", "endividado", "endividada", "cartao de credito", "contas atrasadas", "organizacao financeira", "financas pessoais", "orcamento pessoal", "controlar gastos", "gastar menos"],
    "rotina_manha": ["rotina da manha", "rotina matinal", "manha produtiva"],
    "rotina_noite": ["rotina da noite", "rotina noturna", "antes de dormir"],
    "sono": ["sono", "dormir", "acordar cedo", "acordar", "insonia", "despertador", "dormir cedo"],
    "organizacao": ["organizacao do dia", "organizar o dia", "organizar seu dia", "planejar o dia", "agenda do dia", "lista de tarefas", "organizacao pessoal", "organizar a rotina", "organizacao da semana", "organizar a semana", "planejamento semanal", "organizar a vida"],
    "habito": ["habito", "habitos"],
    "constancia": ["constancia", "consistencia", "consistente"],
    "recomeco": ["recomeco", "comecar do zero", "recomecar", "voltar a comecar"],
    "rotina": ["rotina"],
    "visao": ["visao", "visao de longo prazo", "enxergar longe"],
    "atencao": ["atencao"],
    "liberdade": ["liberdade", "autonomia"],
    "ambiente": ["ambiente", "ambientes", "pessoas ao redor", "circulo social"],
    "silencio": ["silencio"],
    "disciplina": ["disciplina", "disciplinado", "disciplinada"],
    "foco": ["foco", "concentracao", "concentrar"],
    "mentalidade": ["mentalidade"],
    "tempo": ["gestao do tempo", "tempo"],
    "proposito": ["proposito"],
    "identidade": ["identidade"],
    "coragem": ["coragem"],
    "decisoes": ["decisao", "decisoes", "escolhas", "escolher"],
    "transformacao": ["transformacao", "mudar de vida"],
    "objetivos": ["objetivo", "objetivos", "metas", "meta"],
    "prosperidade": ["prosperidade", "abundancia"],
    "lideranca": ["lideranca"],
    "renovacao": ["renovacao"],
    "aprovacao": ["aprovacao social", "aprovacao"],
    "fracasso": ["fracasso"],
}


def normalizar_texto(texto):
    texto = unicodedata.normalize("NFD", texto or "")
    texto = "".join(c for c in texto if unicodedata.category(c) != "Mn")
    return texto.lower()


# Sinonimo comum nao disfarca titulo gemeo: formas equivalentes caem
# na mesma palavra canonica antes da comparacao.
SINONIMOS_TITULO = {
    "sustentar": "manter", "segurar": "manter", "preservar": "manter",
    "abandonar": "largar", "soltar": "largar",
    "iniciar": "comecar", "interromper": "parar", "cessar": "parar",
    "superar": "vencer", "alcancar": "conquistar", "criar": "construir",
    "blindar": "proteger", "defender": "proteger", "guardar": "proteger",
    "enxergar": "ver", "olhar": "ver", "temor": "medo",
    "exaustao": "cansaco", "grana": "dinheiro",
    "endividamento": "divida", "telefone": "celular",
    "smartphone": "celular", "despertar": "acordar",
    "adiamento": "procrastinacao", "procrastinar": "procrastinacao",
    "constante": "constancia", "consistente": "constancia",
    "consistencia": "constancia",
}


def radical(palavra):
    # Plural e forma derivada simples nao disfarcam gemeo:
    # habitos/habito, decisoes/decisao, notificacoes/notificacao.
    if palavra.endswith("coes") and len(palavra) > 5:
        palavra = palavra[:-4] + "cao"
    elif palavra.endswith("oes") and len(palavra) > 4:
        palavra = palavra[:-3] + "ao"
    elif palavra.endswith("es") and len(palavra) > 5:
        palavra = palavra[:-2]
    elif palavra.endswith("s") and len(palavra) > 3:
        palavra = palavra[:-1]
    return SINONIMOS_TITULO.get(palavra, palavra)


def palavras_fortes(titulo):
    palavras = re.findall(r"[a-z0-9]+", normalizar_texto(titulo))
    return {
        radical(p) for p in palavras
        if len(p) >= 3 and p not in STOPWORDS_TITULO
    }


def contem_termo(texto_normalizado, termo):
    return re.search(r"\b" + re.escape(termo) + r"\b", texto_normalizado) is not None


def tema_canonico(tema):
    tema = normalizar_texto(tema or "").strip().replace(" ", "_")
    return ALIASES_TEMA.get(tema, tema)


def classificar_tema_texto(texto):
    texto_normalizado = normalizar_texto(texto)
    for tema, termos in PALAVRAS_TEMA.items():
        if any(contem_termo(texto_normalizado, termo) for termo in termos):
            return tema
    return None


def tema_do_artigo_existente(artigo):
    tema = classificar_tema_texto(artigo.get("title", ""))
    if tema:
        return tema
    resto = " ".join(artigo.get("tags", [])) + " " + artigo.get("category", "")
    return classificar_tema_texto(resto)


def temas_detectados(artigo):
    # Todos os temas mencionados no titulo. A contagem de tema
    # saturado usa esta lista, porque contar so o tema principal
    # classificado subcontava: disciplina aparecia em 22 titulos e a
    # contagem antiga marcava 10. Tags e categoria ficam fora porque
    # inflam a contagem e bloqueariam tema pratico necessario, como
    # constancia, que tem 2 titulos e 16 mencoes em tags.
    texto = normalizar_texto(artigo.get("title", ""))
    return {
        tema for tema, termos in PALAVRAS_TEMA.items()
        if any(contem_termo(texto, termo) for termo in termos)
    }


def ler_artigos_existentes(blog_ts_texto=None):
    if blog_ts_texto is None:
        try:
            with open(BLOG_TS_PATH, encoding="utf-8") as f:
                blog_ts_texto = f.read()
        except FileNotFoundError:
            return []
    artigos = []
    for m in re.finditer(r'title:\s*"((?:[^"\\]|\\.)*)"', blog_ts_texto):
        titulo = m.group(1).replace('\\"', '"').replace("\\\\", "\\")
        antes = blog_ts_texto[max(0, m.start() - 600):m.start()]
        slug_m = list(re.finditer(r'slug:\s*"([^"]+)"', antes))
        slug = slug_m[-1].group(1) if slug_m else ""
        trecho = blog_ts_texto[m.end():m.end() + 3000]
        trecho = trecho.split("content:", 1)[0]
        cat = re.search(r'category:\s*"((?:[^"\\]|\\.)*)"', trecho)
        data_m = re.search(r'date:\s*"([^"]+)"', trecho)
        tags_m = re.search(r"tags:\s*\[([^\]]*)\]", trecho)
        tags = re.findall(r'"((?:[^"\\]|\\.)*)"', tags_m.group(1)) if tags_m else []
        # Corpo entre crases, respeitando escape, para a similaridade
        # de texto contra todos os artigos, redirecionados inclusive.
        content = ""
        ci = blog_ts_texto.find("content: `", m.end())
        if ci != -1:
            i = ci + len("content: `")
            buf = []
            while i < len(blog_ts_texto):
                c = blog_ts_texto[i]
                if c == "\\" and i + 1 < len(blog_ts_texto):
                    buf.append(blog_ts_texto[i + 1])
                    i += 2
                    continue
                if c == "`":
                    break
                buf.append(c)
                i += 1
            content = "".join(buf)
        artigos.append({
            "title": titulo,
            "slug": slug,
            "date": data_m.group(1) if data_m else "",
            "category": cat.group(1) if cat else "",
            "tags": tags,
            "content": content,
        })
    return artigos


STOPWORDS_CORPO = STOPWORDS_TITULO | {
    "nao", "tambem", "mas", "pouco", "todo", "toda", "todos", "todas",
    "outro", "outra", "outros", "outras", "mesmo", "mesma", "pode",
    "podem", "deve", "devem", "faz", "fazer", "feito", "dia", "dias",
    "vez", "vezes", "coisa", "coisas", "bem", "aqui", "sobre", "entre",
    "ate", "apos", "antes", "depois", "durante", "contra", "desde",
    "pelo", "pela", "pelos", "pelas", "num", "numa", "dele", "dela",
    "deles", "delas", "meu", "minha", "nosso", "nossa", "isto",
    "aquilo", "aquele", "aquela", "enquanto", "pois", "portanto",
    "assim", "entao", "ainda", "sempre", "nunca", "talvez", "quase",
    "apenas", "somente", "inclusive", "alem", "disso", "cada", "qualquer",
    "nenhum", "nenhuma", "algum", "alguma", "tanto", "tanta", "quanto",
    "quanta", "onde", "quando", "porque", "sendo", "tendo", "haver",
    "estao", "estava", "foram", "seria", "teria", "pela", "pelo",
}

_CACHE_VETORES_CORPO = {}


def _tokens_corpo(texto):
    return [
        radical(p) for p in re.findall(r"[a-z0-9]+", normalizar_texto(texto))
        if len(p) >= 3 and p not in STOPWORDS_CORPO
    ]


def similaridade_maxima_corpo(content_md, artigos_existentes, slug_novo=None):
    # Cosseno TF-IDF do corpo novo contra o corpo de todos os artigos
    # existentes. Titulo novo com texto gemeo nao passa: 0,35 ou mais
    # reprova na auditoria. Retorna (similaridade, artigo_mais_parecido).
    if not content_md or not artigos_existentes:
        return 0.0, None
    chave_cache = (
        len(artigos_existentes),
        artigos_existentes[0].get("slug", ""),
        artigos_existentes[-1].get("slug", ""),
    )
    if chave_cache not in _CACHE_VETORES_CORPO:
        from collections import Counter as _Counter
        docs = [_Counter(_tokens_corpo(a.get("content", ""))) for a in artigos_existentes]
        total = len(docs)
        df = _Counter()
        for doc in docs:
            for palavra in doc:
                df[palavra] += 1
        idf = {
            palavra: math.log((total + 1) / (contagem + 1)) + 1
            for palavra, contagem in df.items()
        }
        vetores = []
        for doc in docs:
            vetor = {
                palavra: (1 + math.log(contagem)) * idf[palavra]
                for palavra, contagem in doc.items()
            }
            norma = math.sqrt(sum(v * v for v in vetor.values())) or 1
            vetores.append({palavra: v / norma for palavra, v in vetor.items()})
        _CACHE_VETORES_CORPO[chave_cache] = (idf, vetores)
    idf, vetores = _CACHE_VETORES_CORPO[chave_cache]
    from collections import Counter as _Counter
    doc_novo = _Counter(_tokens_corpo(content_md))
    if not doc_novo:
        return 0.0, None
    vetor_novo = {
        palavra: (1 + math.log(contagem)) * idf.get(palavra, math.log(len(vetores) + 1) + 1)
        for palavra, contagem in doc_novo.items()
    }
    norma = math.sqrt(sum(v * v for v in vetor_novo.values())) or 1
    vetor_novo = {palavra: v / norma for palavra, v in vetor_novo.items()}
    melhor, melhor_artigo = 0.0, None
    for artigo, vetor in zip(artigos_existentes, vetores):
        if slug_novo and artigo.get("slug") == slug_novo:
            continue
        if len(vetor_novo) <= len(vetor):
            similaridade = sum(
                valor * vetor.get(palavra, 0)
                for palavra, valor in vetor_novo.items()
            )
        else:
            similaridade = sum(
                valor * vetor_novo.get(palavra, 0)
                for palavra, valor in vetor.items()
            )
        if similaridade > melhor:
            melhor, melhor_artigo = similaridade, artigo
    return melhor, melhor_artigo


def auditar_anti_repeticao(title, tema_principal=None, artigos_existentes=None,
                           content_md=None, slug_novo=None):
    erros = []
    if artigos_existentes is None:
        artigos_existentes = ler_artigos_existentes()
    tema = tema_canonico(tema_principal) if tema_principal else classificar_tema_texto(title)
    tema_titulo = classificar_tema_texto(title)

    if tema in TEMAS_PAUSADOS or tema_titulo in TEMAS_PAUSADOS:
        pausado = tema if tema in TEMAS_PAUSADOS else tema_titulo
        erros.append(
            f"ANTI REPETIÇÃO: tema pausado '{pausado}' (visão, atenção, liberdade, "
            "ambiente e silêncio pausados até os pilares práticos existirem)"
        )

    fortes_novo = palavras_fortes(title)
    if fortes_novo:
        for artigo in artigos_existentes:
            if slug_novo and artigo.get("slug") == slug_novo:
                continue
            fortes_existente = palavras_fortes(artigo.get("title", ""))
            if not fortes_existente:
                continue
            compartilhadas = fortes_novo & fortes_existente
            sem_aguia = compartilhadas - {"aguia"}
            # Metade do titulo menor dos dois: titulo novo longo nao
            # dilui o gemeo contendo o titulo antigo inteiro.
            denominador = min(len(fortes_novo), len(fortes_existente))
            proporcao = len(compartilhadas) / denominador
            # Titulo curto gemeo tambem reprova: 2 palavras alem de
            # aguia com 75% ou mais do titulo menor compartilhado.
            if (len(sem_aguia) >= 3 and proporcao >= 0.5) or (
                len(sem_aguia) >= 2 and proporcao >= 0.75
            ):
                erros.append(
                    "ANTI REPETIÇÃO: título gêmeo de artigo existente "
                    f"'{artigo.get('title', '')}' (compartilha {len(compartilhadas)} de "
                    f"{denominador} palavras fortes do título menor: "
                    f"{', '.join(sorted(compartilhadas))})"
                )
                break

    if content_md:
        similaridade, parecido = similaridade_maxima_corpo(
            content_md, artigos_existentes, slug_novo=slug_novo
        )
        if parecido is not None and similaridade >= 0.35:
            erros.append(
                "ANTI REPETIÇÃO: texto gêmeo de artigo existente "
                f"'{parecido.get('title', '')}' "
                f"(/blog/{parecido.get('slug', '')}, similaridade de corpo "
                f"{similaridade:.2f}, limite 0,35), dor, situação ou "
                "mecanismo precisam ser outros, não o mesmo texto com "
                "título trocado"
            )

    # Saturacao vale para o tema selecionado e para o tema que o titulo
    # realmente anuncia: titulo que desvia para tema saturado reprova
    # mesmo se a selecao era de dor livre.
    for tema_checar in {t for t in (tema, tema_titulo) if t}:
        total_tema = sum(
            1 for artigo in artigos_existentes
            if tema_checar in temas_detectados(artigo)
        )
        if total_tema >= 15:
            erros.append(
                f"ANTI REPETIÇÃO: tema '{tema_checar}' já tem {total_tema} artigos "
                "(limite de 15), escolha dor prática com menos artigos"
            )

    # Cota movel: janela dos 9 mais recentes mais o artigo novo fecha 10.
    # Artigo pratico sempre passa nesta cota, mesmo com historico fraco,
    # para a cota subir sem travar a publicacao. Artigo nao pratico so
    # passa se a janela resultante mantiver pelo menos 6 praticos em 10.
    janela = artigos_existentes[:9]
    praticos_janela = sum(
        1 for artigo in janela if tema_do_artigo_existente(artigo) in TEMAS_PRATICOS
    )
    if tema not in TEMAS_PRATICOS:
        proporcao = praticos_janela / (len(janela) + 1)
        if proporcao < 0.6:
            erros.append(
                "ANTI REPETIÇÃO: cota de dor prática, pelo menos 6 de cada 10 "
                f"artigos novos práticos (janela atual com {praticos_janela} práticos "
                f"em {len(janela)} recentes), este artigo precisa ser de dor prática"
            )

    # Slug novo nao pode colidir com slug existente nem com slug
    # redirecionado: colisao e gemeo disfarcado e quebra a URL antiga.
    if slug_novo:
        slugs_existentes = {a.get("slug", "") for a in artigos_existentes}
        if slug_novo in slugs_existentes:
            erros.append(
                f"ANTI REPETIÇÃO: slug '{slug_novo}' já existe no blog, "
                "título precisa de dor ou situação diferente"
            )
        elif slug_novo in ler_slugs_redirecionados():
            erros.append(
                f"ANTI REPETIÇÃO: slug '{slug_novo}' é página redirecionada "
                "para um pilar, título precisa de dor ou situação diferente"
            )

    titulo_normalizado = normalizar_texto(title).strip()
    if contem_termo(titulo_normalizado, "aguia"):
        com_aguia = sum(
            1 for artigo in janela
            if contem_termo(normalizar_texto(artigo.get("title", "")), "aguia")
        )
        if com_aguia >= 2:
            erros.append(
                "ANTI REPETIÇÃO: teto de águia no título, no máximo 2 de cada 10 "
                f"(janela atual já tem {com_aguia}), título sem águia"
            )
    if titulo_normalizado.startswith("a aguia "):
        comecando = sum(
            1 for artigo in janela
            if normalizar_texto(artigo.get("title", "")).strip().startswith("a aguia ")
        )
        if comecando >= 1:
            erros.append(
                "ANTI REPETIÇÃO: teto de título começando com A Águia, no máximo "
                f"1 de cada 10 (janela atual já tem {comecando})"
            )

    return erros
# FIM TRAVA ANTI REPETICAO


def ler_slugs_redirecionados(seo_ts_texto=None):
    # Fonte unica dos redirects: src/lib/seo.ts. Link interno e slug
    # novo nunca apontam para pagina redirecionada.
    if seo_ts_texto is None:
        try:
            with open("src/lib/seo.ts", encoding="utf-8") as f:
                seo_ts_texto = f.read()
        except FileNotFoundError:
            return set()
    slugs = set()
    bloco = seo_ts_texto.split("REDIRECTED_SLUGS", 1)
    if len(bloco) > 1:
        slugs |= set(re.findall(r'"([a-z0-9-]+)"', bloco[1].split("]);", 1)[0]))
    legado = seo_ts_texto.split("LEGACY_SLUG_REDIRECTS", 1)
    if len(legado) > 1:
        slugs |= set(re.findall(
            r'"([a-z0-9-]+)"\s*:', legado[1].split("};", 1)[0]
        ))
    return slugs


# Pilar indexavel por tema de dor: destino dos links internos de todo
# artigo novo. A selecao confere na fonte que o pilar existe, nao esta
# redirecionado e tem corpo completo, entao pilar fundido no futuro sai
# da lista sozinho e entra o proximo candidato.
PILARES_POR_TEMA = {
    "procrastinacao": ["a-mentalidade-de-aguia-visao-sem-acao-nao-transforma", "disciplina-supera-motivacao", "o-tempo-nao-perdoa-quem-espera-a-licao-da-aguia-sobre-recomecar"],
    "constancia": ["a-identidade-da-aguia-capacidade-de-sustentar-uma-nova-realidade", "disciplina-supera-motivacao", "a-aguia-nao-apressa-o-voo-sustentando-a-nova-realidade"],
    "habito": ["a-aguia-e-o-desconforto-do-crescimento", "o-voo-que-exige-a-queda-identidade-e-o-desconforto-de-se-tornar", "disciplina-supera-motivacao"],
    "rotina_manha": ["rotina-de-alta-performance", "a-mentalidade-de-aguia-o-poder-do-silencio-na-busca-do-foco", "disciplina-supera-motivacao"],
    "rotina_noite": ["rotina-de-alta-performance", "o-poder-do-silencio-e-a-renovacao-da-aguia", "a-aguia-que-precisa-pousar-para-voar"],
    "rotina": ["rotina-de-alta-performance", "a-mentalidade-da-aguia-renovando-se-para-prosperar", "disciplina-supera-motivacao"],
    "celular": ["atencao-o-recurso-mais-valioso-da-vida", "o-silencio-da-aguia-em-um-mundo-de-ruidos", "a-aguia-e-a-sindrome-da-informacao"],
    "sono": ["a-aguia-que-precisa-pousar-para-voar", "o-poder-do-silencio-e-a-renovacao-da-aguia", "rotina-de-alta-performance"],
    "divida": ["mentalidade-de-aguia-prosperidade-na-adversidade", "a-aguia-e-a-prosperidade-disciplina-alem-da-visao", "a-visao-que-constroi-imperios-decisoes-de-hoje-liberdade-de-amanha"],
    "foco_trabalho": ["aguias-em-fuga-a-libertacao-que-exige-escolha", "a-mente-da-aguia-escolhas-que-definem-a-vida", "foco-e-protecao-da-atencao-a-licao-da-aguia-na-adversidade"],
    "foco_estudos": ["a-atencao-da-aguia-a-chave-para-a-transformacao-pessoal", "disciplina-supera-motivacao", "a-identidade-da-aguia-capacidade-de-sustentar-uma-nova-realidade"],
    "treino": ["a-aguia-nao-apressa-o-voo-tempo-identidade-e-a-arte-de-nao-reagir", "disciplina-supera-motivacao", "a-identidade-da-aguia-capacidade-de-sustentar-uma-nova-realidade"],
    "preguica": ["disciplina-supera-motivacao", "a-mentalidade-de-aguia-visao-sem-acao-nao-transforma", "o-gancho-o-chamado-da-aguia"],
    "autossabotagem": ["a-altura-do-voo-exige-o-desapego-do-ninho", "o-peso-invisivel-da-aprovacao-alheia", "disciplina-supera-motivacao"],
    "comparacao": ["o-preco-invisivel-de-comparar-sua-trajetoria-com-a-dos-outros", "a-aguia-e-a-armadilha-da-comparacao", "o-voo-solitario-por-que-comparar-sua-jornada-apaga-sua-propria-luz"],
    "organizacao": ["a-visao-da-aguia-atencao-como-chave-para-um-proposito-duradouro", "rotina-de-alta-performance", "mentalidade-de-aguia"],
    "recomeco": ["resiliencia-e-recomeco-a-aguia-nao-espera-o-vento", "o-ciclo-da-renovacao-a-arte-de-recomecar-apos-o-fracasso", "disciplina-supera-motivacao"],
    "limites": ["liberdade-escolha-responsavel-e-autonomia", "lideranca-e-assumir-o-voo-que-so-voce-pode-fazer", "o-voo-solitario-por-que-a-aguia-nao-pede-permissao-para-subir"],
    "solidao": ["a-aguia-e-o-silencio-quando-o-ruido-cesa", "o-voo-solitario-por-que-a-aguia-nao-pede-permissao-para-subir", "disciplina-supera-motivacao"],
    "ansiedade": ["a-aguia-e-o-tempo-construindo-futuro-em-um-mundo-de-urgencias", "a-tempestade-que-ensina-a-voar", "rotina-de-alta-performance"],
    "renda_digital": ["primeiros-passos-era-digital", "aguia-e-o-dinheiro", "a-aguia-e-a-prosperidade-disciplina-alem-da-visao"],
}
PILARES_GERAIS = ["disciplina-supera-motivacao", "rotina-de-alta-performance", "mentalidade-de-aguia"]


def selecionar_pilares(tema_principal, artigos_existentes, slug_novo=None):
    # 2 a 3 pilares validados na fonte: existe, indexavel, corpo
    # completo e diferente do artigo novo. Sem pilar valido, lista
    # vazia e a auditoria reprova, nunca publica sem link interno.
    redirecionados = ler_slugs_redirecionados()
    por_slug = {a.get("slug", ""): a for a in artigos_existentes}
    candidatos = PILARES_POR_TEMA.get(tema_canonico(tema_principal or ""), []) + PILARES_GERAIS
    pilares = []
    for slug in candidatos:
        artigo = por_slug.get(slug)
        if not artigo or slug in redirecionados or slug == slug_novo:
            continue
        if len((artigo.get("content") or "").split()) < 1500:
            continue
        if slug not in [p["slug"] for p in pilares]:
            pilares.append({"slug": slug, "title": artigo.get("title", slug)})
        if len(pilares) >= 3:
            break
    return pilares



UNSPLASH_QUERIES = {
    "aguia_liberdade":  ["eagle flying sky", "eagle soaring clouds", "bird freedom sky"],
    "prosperidade":     ["success mountain peak", "abundance sunrise", "wealthy mindset"],
    "mentalidade":      ["focus determination sunrise", "mind power meditation", "discipline training"],
    "renovacao":        ["transformation butterfly nature", "renewal dawn light", "rebirth nature"],
    "lideranca":        ["mountain summit leader", "leadership vision horizon", "strong leader"],
    "foco":             ["focus target arrow", "laser focus discipline", "concentration work"],
    "coragem":          ["storm courage sky", "brave challenge mountain", "overcome fear"],
    "visao":            ["aerial view horizon", "wide view landscape", "strategic vision sky"],
    "abundancia":       ["abundance nature light", "golden harvest prosperity", "rich nature golden"],
    "transformacao":    ["light growth forest", "personal growth sunrise", "change transformation"],
    "liberdade":        ["open road freedom sky", "lone traveler horizon", "wide open landscape"],
    "disciplina":       ["discipline training focus", "early morning run", "athlete discipline"],
    "identidade":       ["reflection mirror light", "self discovery nature", "identity journey"],
    "silencio":         ["calm lake reflection", "quiet forest fog", "silence nature solitude"],
    "ambiente":         ["environment influence nature", "urban crowd contrast", "peaceful forest path"],
    "proposito":        ["compass direction path", "purpose journey road", "mission clarity light"],
    "fracasso":         ["storm resilience comeback", "broken chains freedom", "rising after fall"],
    "decisoes":         ["crossroads path decision", "choice direction road", "strategic thinking"],
    "atencao":          ["focus lens sharp", "target precision aim", "selective attention light"],
    "tempo":            ["hourglass time light", "sunrise long exposure", "time passing nature"],
    "procrastinacao":   ["person desk delayed task", "calendar deadline stress", "unfinished work desk"],
    "habito":           ["daily habit notebook", "morning routine checklist", "small daily progress"],
    "constancia":       ["runner daily training", "steps progress mountain", "consistent practice"],
    "rotina":           ["organized desk planner", "morning routine coffee notebook", "daily schedule planning"],
    "foco_celular":     ["phone notifications distraction", "person working phone aside", "smartphone focus desk"],
    "sono":             ["sleep night calm bedroom", "alarm clock morning light", "restful sleep dark"],
    "divida":           ["bills calculator desk", "budget planning notebook", "credit card debt stress"],
    "organizacao_dia":  ["planner agenda organized desk", "daily task list notebook", "calendar planning morning"],
    "rotina_manha":     ["morning routine sunrise notebook", "man waking up early light"],
    "rotina_noite":     ["night routine journal lamp", "evening planning notebook calm"],
    "celular":          ["phone notifications distraction", "person putting phone away"],
    "foco_trabalho":    ["focused work desk laptop", "deep work office concentration"],
    "foco_estudos":     ["studying desk books focus", "student notebook concentration"],
    "treino":           ["gym training discipline man", "early morning workout"],
    "preguica":         ["tired man couch morning", "man starting task desk"],
    "autossabotagem":   ["man thinking window decision", "person hesitating crossroads"],
    "comparacao":       ["man looking phone social media", "person comparing phone night"],
    "organizacao":      ["weekly planner organized desk", "calendar planning week"],
    "recomeco":         ["new beginning sunrise road", "man starting over dawn"],
    "limites":          ["man saying no boundary", "person closing door calm"],
    "solidao":          ["man alone quiet morning coffee", "solitude window light"],
    "ansiedade":        ["man stressed desk breathing", "calm breathing morning light"],
    "renda_digital":    ["man working laptop home skill", "online work notebook focus"],
}
DEFAULT_UNSPLASH_QUERIES = ["eagle sky freedom", "eagle soaring", "mountain eagle sunrise"]


def buscar_imagem_unsplash(image_key):
    queries = UNSPLASH_QUERIES.get(image_key, []) + DEFAULT_UNSPLASH_QUERIES
    for query in queries:
        try:
            url = (
                f"https://api.unsplash.com/photos/random"
                f"?query={urllib.parse.quote(query)}"
                f"&orientation=landscape"
                f"&content_filter=high"
            )
            req = urllib.request.Request(
                url,
                headers={
                    "Authorization": f"Client-ID {unsplash_key}",
                    "Accept-Version": "v1",
                },
            )
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read())
                img_url = data["urls"]["regular"]
                if "?" in img_url:
                    img_url = img_url.split("?")[0] + "?w=1200&q=85&fit=crop&auto=format"
                else:
                    img_url = img_url + "?w=1200&q=85&fit=crop&auto=format"
                photographer = data.get("user", {}).get("name", "Unsplash")
                photo_id = data.get("id", "")
                print(f"Unsplash OK [{query}]: {photographer}, {photo_id}")
                return img_url
        except Exception as e:
            print(f"Unsplash falhou [{query}]: {e}")
            continue
    seed = abs(hash(timestamp)) % 9999
    fallback = f"https://source.unsplash.com/1200x630/?eagle&sig={seed}"
    print(f"Unsplash source fallback: {fallback}")
    return fallback


# ──────────────────────────────────────────────────────────────────────────────
# TEMAS E ÂNGULOS
# ──────────────────────────────────────────────────────────────────────────────

# Nova regra de 02/jan/2027: tema novo de visao, atencao, liberdade,
# ambiente e silencio pausado ate os pilares praticos existirem.
# Banco de temas de dor incluido por ordem do Fome em 02/jan/2027:
# incluir novos temas no gerador e focar sempre na dor. Cada tema traz
# as buscas provaveis em portugues que o homem digita no Google, para o
# titulo nascer da busca, e descricoes de dor dentro do territorio do
# produto, mente, disciplina e riqueza no digital, sem promessa de
# resultado, dinheiro, cura ou diagnostico. Ansiedade aqui e so
# comportamento e rotina do dia a dia, sem diagnostico nem tratamento.
# Renda no digital e habilidade, constancia e execucao com pe no chao,
# sem promessa de ganho. Tema do banco que ja estiver saturado no blog
# continua no banco, mas a trava de 15 ou mais artigos segura a selecao
# ate fazer sentido. Selecao mira 10 de 10 de dor pratica enquanto
# houver tema livre, com piso de 6 de cada 10 na auditoria.
BANCO_TEMAS_DOR = {
    "procrastinacao": {
        "buscas": ["como parar de procrastinar", "por que eu procrastino tanto", "como parar de deixar tudo para depois", "procrastinacao como vencer"],
        "descricoes": ["como parar de procrastinar mesmo sabendo o que fazer", "por que você adia a tarefa importante e faz o resto", "deixar para amanhã: o custo de adiar de novo"],
    },
    "constancia": {
        "buscas": ["como ter constancia", "como ser constante", "como manter constancia sem motivacao", "constancia como desenvolver"],
        "descricoes": ["como manter constância quando a motivação some", "constância depois de falhar um dia, como voltar sem zerar", "constância silenciosa: pouco todo dia vence muito uma vez"],
    },
    "habito": {
        "buscas": ["como criar um habito", "como manter um habito", "quanto tempo para criar um habito", "como mudar habitos ruins"],
        "descricoes": ["como criar um hábito pequeno e manter nos dias ruins", "hábito que dura: gatilho, ação mínima e recompensa simples", "como não quebrar o hábito no fim de semana"],
    },
    "rotina_manha": {
        "buscas": ["rotina da manha produtiva", "como montar rotina da manha", "o que fazer ao acordar", "rotina matinal simples"],
        "descricoes": ["rotina da manhã simples para começar o dia sem correria", "primeira hora do dia sem celular: o que fazer ao acordar"],
    },
    "rotina_noite": {
        "buscas": ["rotina da noite produtiva", "o que fazer antes de dormir", "como montar rotina noturna", "como fechar o dia bem"],
        "descricoes": ["rotina da noite para fechar o dia e preparar amanhã", "antes de dormir: revisar o dia e deixar amanhã pronto em 10 minutos"],
    },
    "celular": {
        "buscas": ["como largar o celular", "como parar de mexer no celular", "vicio em celular como sair", "como diminuir tempo de tela", "celular roubando meu foco"],
        "descricoes": ["como focar sem pegar o celular toda hora", "celular e notificações quebrando seu foco no meio do dia", "redes sociais roubando a noite: como recuperar o tempo de tela"],
    },
    "sono": {
        "buscas": ["como acordar cedo", "como dormir melhor", "como acordar no horario", "insonia o que fazer para dormir", "como ter sono de qualidade"],
        "descricoes": ["como acordar no horário sem depender de 5 alarmes", "como dormir melhor sem tela até a hora de deitar", "acordar cansado todo dia: o que ajustar na rotina do sono"],
    },
    "divida": {
        "buscas": ["como sair da divida", "como sair do endividamento", "como organizar as financas", "como controlar gastos", "salario acaba antes do mes o que fazer"],
        "descricoes": ["como sair da dívida do cartão sem ganhar mais por enquanto", "dívida tirando o sono: por onde começar a pagar", "como organizar o dinheiro do mês com pouco salário, sem promessa de renda"],
    },
    "foco_trabalho": {
        "buscas": ["como ter foco no trabalho", "como se concentrar no trabalho", "como ser mais produtivo no trabalho", "falta de foco no trabalho o que fazer"],
        "descricoes": ["como manter foco no trabalho com interrupção toda hora", "blocos de trabalho profundo em dia comum de escritório e casa"],
    },
    "foco_estudos": {
        "buscas": ["como ter foco nos estudos", "como estudar sem distracao", "como manter constancia nos estudos", "como estudar todo dia"],
        "descricoes": ["como estudar sem pegar o celular a cada 10 minutos", "constância nos estudos para quem trabalha o dia todo"],
    },
    "treino": {
        "buscas": ["como manter disciplina no treino", "como nao faltar na academia", "como criar constancia no treino", "falta de vontade de treinar o que fazer"],
        "descricoes": ["como manter disciplina no treino nos dias sem vontade", "faltar na academia toda semana: sistema para voltar sem culpa"],
    },
    "preguica": {
        "buscas": ["como vencer a preguica", "falta de vontade de fazer as coisas", "sem animo para nada o que fazer", "como sair da preguica"],
        "descricoes": ["preguiça e falta de vontade: começar pelo passo de 2 minutos", "sem ânimo para começar: o que fazer antes da vontade aparecer"],
    },
    "autossabotagem": {
        "buscas": ["o que e autossabotagem", "como parar de se sabotar", "por que eu me saboto", "autossabotagem como vencer"],
        "descricoes": ["autossabotagem: quando você estraga o que estava dando certo", "como parar de se sabotar na véspera do resultado"],
    },
    "comparacao": {
        "buscas": ["como parar de se comparar", "comparacao nas redes sociais", "por que me comparo com os outros", "como parar de olhar a vida dos outros"],
        "descricoes": ["comparação nas redes sociais roubando seu dia: como sair do ciclo", "todo mundo avançando menos você: o que a comparação esconde"],
    },
    "organizacao": {
        "buscas": ["como organizar o dia", "como organizar a semana", "como organizar a vida", "como planejar o dia", "como fazer lista de tarefas que funciona"],
        "descricoes": ["como organizar o dia em 10 minutos sem lista infinita", "como organizar a semana no domingo em 30 minutos", "como reorganizar o dia quando tudo sai do plano"],
    },
    "recomeco": {
        "buscas": ["como comecar do zero", "como recomecar a vida", "como voltar a comecar depois de parar", "recomeco por onde comecar"],
        "descricoes": ["começar do zero depois dos 30: primeiro passo prático, sem romantizar", "recomeço prático: voltar a treinar, estudar e organizar o dinheiro um de cada vez"],
    },
    "limites": {
        "buscas": ["como aprender a dizer nao", "como dizer nao sem culpa", "como parar de agradar todo mundo", "como colocar limites nas pessoas"],
        "descricoes": ["como dizer não sem culpa e sem brigar com todo mundo", "agradar todo mundo e ficar sem tempo para você: limites na prática"],
    },
    "solidao": {
        "buscas": ["como lidar com a solidao", "solidao o que fazer", "como aproveitar ficar sozinho", "silencio produtivo como usar"],
        "descricoes": ["solidão e silêncio produtivo: usar o tempo sozinho para construir, sem repetir o discurso antigo", "ficar sozinho sem se isolar: rotina de quem está construindo em silêncio"],
    },
    "ansiedade": {
        "buscas": ["ansiedade no dia a dia o que fazer", "mente acelerada como acalmar", "como diminuir a preocupacao constante", "inquietacao e falta de foco"],
        "descricoes": ["mente acelerada no dia a dia: rotina e comportamento para baixar o ruído, sem diagnóstico", "preocupação constante roubando o foco: o que organizar primeiro"],
    },
    "renda_digital": {
        "buscas": ["como comecar a renda extra online", "habilidade digital para comecar do zero", "como trabalhar online com constancia", "renda no digital por onde comecar"],
        "descricoes": ["renda no digital com pé no chão: habilidade, constância e execução, sem promessa de ganho", "começar uma habilidade digital do zero e manter 1 hora por dia"],
    },
}


def _pool_do_banco(chaves):
    pool = []
    for chave in chaves:
        for descricao in BANCO_TEMAS_DOR[chave]["descricoes"]:
            pool.append((chave, descricao))
    return pool


# Pools por periodo so com dor pratica do banco: mirando 10 de 10
# enquanto houver tema livre, piso de 6 de cada 10 na auditoria.
TEMAS_MANHA = _pool_do_banco([
    "organizacao", "rotina_manha", "habito", "procrastinacao",
    "celular", "sono", "constancia", "preguica", "foco_trabalho",
    "treino",
])
TEMAS_TARDE = _pool_do_banco([
    "procrastinacao", "celular", "constancia", "foco_trabalho",
    "foco_estudos", "organizacao", "divida", "autossabotagem",
    "comparacao", "renda_digital",
])
TEMAS_NOITE = _pool_do_banco([
    "sono", "divida", "rotina_noite", "habito", "procrastinacao",
    "organizacao", "constancia", "recomeco", "limites", "solidao",
    "ansiedade",
])

# Angulos de dor pratica e busca, sem exigir aguia no titulo. A metafora
# da aguia pode aparecer no corpo quando ajuda, nunca como molde.
ANGULOS = [
    "Dor de busca direta: abrir com a cena exata de quem procura esse tema no Google e entregar a virada prática.",
    "Erro caro: mostrar o erro mais comum nesse tema, quanto ele custa por semana e a correção simples.",
    "Sistema mínimo: reduzir o tema a um sistema de poucos passos que cabe num dia comum, sem rotina perfeita.",
    "Diagnóstico: ajudar o leitor a descobrir em qual ponto ele trava, com perguntas concretas de sim ou não.",
    "Plano de hoje: o que fazer nas próximas 24 horas, hora a hora ou bloco a bloco, sem comprar nada.",
    "Antes e depois do comportamento: contrastar o dia de quem repete o padrão com o dia de quem aplica a regra.",
    "Regra se então: transformar a intenção em plano se acontecer X, então faço Y, para o dia ruim.",
    "Custo acumulado: somar o preço de repetir o padrão por 30, 90 e 365 dias, sem promessa de resultado.",
    "Checklist enxuto: lista curta de conferência para usar no momento da dor, não teoria solta.",
    "História ilustrativa: cena hipotética de uma pessoa comum travando nesse ponto e destravando com a regra.",
]

# Formato gira a cada artigo. Nem todo artigo tem passo a passo, erros
# comuns e perguntas frequentes ao mesmo tempo.
FORMATOS_ARTIGO = [
    "história e sistema: cena concreta, problema, virada, sistema explicado, exemplo prático, plano de hoje e conclusão, sem passo a passo numerado e sem erros comuns como seção",
    "passo a passo: cena curta, problema, passo a passo numerado aplicável, exemplo prático, próximo passo e conclusão, sem erros comuns e sem perguntas frequentes",
    "erros comuns: cena curta, problema, erros comuns com a correção de cada um, exemplo prático, resumo do caminho e conclusão, sem passo a passo numerado",
    "perguntas frequentes: cena curta, problema, sistema explicado, perguntas frequentes reais de busca com respostas curtas e conclusão, sem passo a passo numerado e sem erros comuns",
    "checklist e plano de 7 dias: cena curta, problema, checklist enxuto, plano de 7 dias dia a dia, exemplo prático e conclusão",
    "diagnóstico e regra se então: cena curta, diagnóstico com perguntas, virada, regras se então para os travamentos, plano de hoje e conclusão",
]

if hour < 12:
    pool = TEMAS_MANHA
    period = "manha"
    sensacao = "Eu sei o que fazer hoje e por onde começar."
elif hour < 19:
    pool = TEMAS_TARDE
    period = "tarde"
    sensacao = "Eu preciso parar de esperar e começar a agir."
else:
    pool = TEMAS_NOITE
    period = "noite"
    sensacao = "Amanhã eu começo diferente, com plano concreto."

# Selecao ja respeita a trava: fora tema pausado, fora tema com 15 ou
# mais artigos. Pool so tem dor pratica do banco, mirando 10 de 10
# enquanto houver tema livre, com piso de 6 de cada 10 na auditoria.
artigos_existentes = ler_artigos_existentes(_blog_ts)
contagem_temas = {}
for _artigo in artigos_existentes:
    for _tema_existente in temas_detectados(_artigo):
        contagem_temas[_tema_existente] = contagem_temas.get(_tema_existente, 0) + 1
_janela_recente = artigos_existentes[:9]
_praticos_janela = sum(
    1 for _artigo in _janela_recente
    if tema_do_artigo_existente(_artigo) in TEMAS_PRATICOS
)
precisa_pratico = (_praticos_janela / (len(_janela_recente) + 1)) < 0.6
pool_filtrado = [
    (chave, descricao) for chave, descricao in pool
    if tema_canonico(chave) not in TEMAS_PAUSADOS
    and contagem_temas.get(tema_canonico(chave), 0) < 15
    and (not precisa_pratico or tema_canonico(chave) in TEMAS_PRATICOS)
]
if not pool_filtrado:
    _fallback_pratico = _pool_do_banco(list(BANCO_TEMAS_DOR.keys()))
    # Fallback tambem passa pela trava: tema pausado ou saturado nao
    # entra nem como reserva. Sem tema livre, nao publica naquele dia.
    pool_filtrado = sorted(
        [
            item for item in _fallback_pratico
            if tema_canonico(item[0]) not in TEMAS_PAUSADOS
            and contagem_temas.get(tema_canonico(item[0]), 0) < 15
        ],
        key=lambda item: contagem_temas.get(tema_canonico(item[0]), 0),
    )[:10]
    if not pool_filtrado:
        print("ANTI REPETIÇÃO: nenhum tema livre sem saturação. Abortando sem publicar.")
        sys.exit(1)

image_key, tema_desc = random.choice(pool_filtrado)
angulo = random.choice(ANGULOS)
formato_artigo = random.choice(FORMATOS_ARTIGO)
# Titulo nasce da busca: pergunta ou como na maioria das vezes.
forma_titulo = random.choice(["como", "pergunta", "como", "pergunta", "dor direta"])
_com_aguia_janela = sum(
    1 for _artigo in _janela_recente
    if contem_termo(normalizar_texto(_artigo.get("title", "")), "aguia")
)
_comecando_aguia_janela = sum(
    1 for _artigo in _janela_recente
    if normalizar_texto(_artigo.get("title", "")).strip().startswith("a aguia ")
)
# Aguia no titulo e excecao dentro do teto de 2 em 10, nunca o padrao.
permitir_aguia_titulo = _com_aguia_janela < 2 and random.random() < 0.2
permitir_comecar_a_aguia = (
    permitir_aguia_titulo and _comecando_aguia_janela < 1 and random.random() < 0.5
)

category_map = {
    "manha": ["Disciplina", "Hábitos e Rotina", "Foco e Execução"],
    "tarde": ["Disciplina", "Hábitos e Rotina", "Foco e Execução"],
    "noite": ["Hábitos e Rotina", "Disciplina", "Foco e Execução"],
}
category = random.choice(category_map[period])

tags_map = {
    "aguia_liberdade":  ["arquétipo da águia", "liberdade", "simbolismo"],
    "prosperidade":     ["prosperidade", "abundância", "mentalidade financeira"],
    "mentalidade":      ["mentalidade de águia", "alto desempenho", "crescimento pessoal"],
    "renovacao":        ["renovação", "transformação", "recomeço"],
    "lideranca":        ["liderança", "responsabilidade", "visão estratégica"],
    "foco":             ["foco", "disciplina", "proteção da atenção"],
    "coragem":          ["coragem", "resiliência", "superação"],
    "visao":            ["visão", "estratégia", "longo prazo"],
    "abundancia":       ["abundância", "consciência financeira", "prosperidade"],
    "transformacao":    ["transformação", "mudança de nível", "desenvolvimento pessoal"],
    "liberdade":        ["liberdade", "autonomia", "escolhas"],
    "disciplina":       ["disciplina", "constância", "resultados"],
    "identidade":       ["identidade", "autoconhecimento", "propósito"],
    "silencio":         ["silêncio", "clareza mental", "foco"],
    "ambiente":         ["ambiente", "influências", "mentalidade"],
    "proposito":        ["propósito", "direção de vida", "clareza"],
    "fracasso":         ["resiliência", "recomeço", "superação"],
    "decisoes":         ["decisões", "clareza", "estratégia"],
    "atencao":          ["atenção", "foco", "presença"],
    "tempo":            ["tempo", "visão de futuro", "disciplina"],
    "aprovacao":        ["aprovação social", "autenticidade", "liberdade"],
    "procrastinacao":   ["procrastinação", "foco", "execução"],
    "habito":           ["hábito", "constância", "rotina"],
    "constancia":       ["constância", "hábito", "disciplina"],
    "rotina":           ["rotina", "organização do dia", "hábito"],
    "foco_celular":     ["celular", "foco", "notificações"],
    "sono":             ["sono", "rotina", "energia"],
    "divida":           ["dívida", "dinheiro", "organização financeira"],
    "organizacao_dia":  ["organização do dia", "rotina", "planejamento"],
    "rotina_manha":     ["rotina da manhã", "hábito", "acordar cedo"],
    "rotina_noite":     ["rotina da noite", "sono", "planejamento"],
    "celular":          ["celular", "foco", "redes sociais"],
    "foco_trabalho":    ["foco no trabalho", "produtividade", "execução"],
    "foco_estudos":     ["foco nos estudos", "constância", "aprendizado"],
    "treino":           ["treino", "disciplina", "constância"],
    "preguica":         ["preguiça", "falta de vontade", "execução"],
    "autossabotagem":   ["autossabotagem", "comportamento", "execução"],
    "comparacao":       ["comparação", "redes sociais", "foco"],
    "organizacao":      ["organização do dia", "organização da semana", "planejamento"],
    "recomeco":         ["recomeço", "começar do zero", "constância"],
    "limites":          ["dizer não", "limites", "tempo"],
    "solidao":          ["solidão", "silêncio produtivo", "foco"],
    "ansiedade":        ["ansiedade no dia a dia", "rotina", "foco"],
    "renda_digital":    ["renda no digital", "habilidade", "constância"],
    "objetivos":        ["objetivos", "metas", "planejamento"],
}
tags = tags_map.get(image_key, ["disciplina", "hábito", "execução"])

# Venda fica no template do artigo, bloco no meio e bloco final. O bloco
# antigo de venda nao entra no conteudo e a auditoria o reprova pelo nome.


# ──────────────────────────────────────────────────────────────────────────────
# AUDITORIA DE QUALIDADE E SEO
# Retorna dict com 'aprovado' (bool) e 'erros' (list[str])
# ──────────────────────────────────────────────────────────────────────────────


# Titulo buscavel e clicavel, regra de 02/jan/2027 a partir da
# documentacao do Google sobre link de titulo: descritivo, conciso,
# distinto por pagina, sem excesso de palavra-chave, marca curta e
# titulo principal claro. O Google monta o link de titulo de varias
# fontes, title, H1, og:title e texto da pagina, e pode reescrever
# titulo vago, repetido ou que nao reflete o conteudo. A pagina do
# blog acrescenta " | Blog O Codigo Aguia" ao title, entao o titulo
# do artigo fica curto para a dor nao cortar no celular.
TITULO_MIN_CHARS = 28
TITULO_MAX_CHARS = 62
TERMOS_DOR_TITULO = [
    "procrastinacao", "procrastinar", "adiando", "adiar", "constancia",
    "habito", "rotina", "celular", "notificacao", "notificacoes",
    "redes sociais", "sono", "dormir", "acordar", "insonia", "divida",
    "endividado", "contas atrasadas", "cartao de credito", "dinheiro",
    "treino", "academia", "foco", "concentracao", "disciplina",
    "preguica", "falta de vontade", "vontade", "ansiedade", "organizacao",
    "organizar", "agenda", "tarefas", "trabalho", "estudo", "estudar",
    "comparacao", "comparar", "autossabotagem", "dizer nao", "limites",
    "recomeco", "recomecar", "medo", "aprovacao", "excesso de informacao",
    "urgencia", "cansaco", "motivacao", "execucao", "tempo",
]
MARCADORES_INTENCAO_TITULO = [
    "como ", "por que ", "porque ", "o que fazer", "quando ", "qual ",
    "quais ", "erro", "erros", "plano", "checklist", "guia",
    "passo a passo", "sinais", "diferenca", "vale a pena", "ajustes",
    "regras", "sem ", "para de ", "parar de ", "sair da", "sair do",
    "manter", "criar", "organizar", "proteger",
]
PROMESSAS_PROIBIDAS_TITULO = [
    r"\bsegredo\b", r"\btruque\b", r"\bmilagre\b", r"\bgarantid[oa]\b",
    r"dinheiro (facil|rapido)", r"fique rico", r"enriqueca",
    r"\bcure\b", r"\bcura\b", r"elimine a ansiedade", r"nunca mais",
    r"resultado garantido", r"sem esforco", r"da noite para o dia",
    r"voce nao vai acreditar", r"chocante", r"inacreditavel",
    r"o que ninguem te conta", r"\b100%\b",
]

def auditar_titulo_buscavel(title, excerpt="", content_md=""):
    """Checagem objetiva de titulo de dor. Retorna lista de erros."""
    erros = []
    titulo = (title or "").strip()
    normalizado = normalizar_texto(titulo).strip()
    palavras = re.findall(r"[a-z0-9]+", normalizado)
    if len(titulo) < TITULO_MIN_CHARS or len(titulo) > TITULO_MAX_CHARS:
        erros.append(
            f"TITULO: comprimento fora da faixa buscavel ({len(titulo)} chars; "
            f"alvo {TITULO_MIN_CHARS} a {TITULO_MAX_CHARS}, ideal 38 a 58, "
            "porque a pagina acrescenta a marca e o Google corta no celular)"
        )
    # Dor presente e cedo: quem busca reconhece a propria dor nas
    # primeiras palavras, antes do corte da tela.
    posicoes_dor = []
    for termo in TERMOS_DOR_TITULO:
        m = re.search(r"\b" + re.escape(termo) + r"\b", normalizado)
        if m:
            posicoes_dor.append(len(re.findall(r"[a-z0-9]+", normalizado[:m.start()])))
    if not posicoes_dor:
        erros.append(
            "TITULO: sem palavra de dor pesquisavel (procrastinacao, "
            "constancia, habito, celular, sono, divida, treino, rotina e "
            "outras dores do tema), titulo de marca nao e buscavel"
        )
    elif min(posicoes_dor) > 7:
        erros.append(
            "TITULO: palavra de dor tarde demais no titulo, dor nas "
            "primeiras 8 palavras para nao cortar no celular"
        )
    if not any(m in (" " + normalizado + " ") for m in MARCADORES_INTENCAO_TITULO) and "?" not in titulo:
        erros.append(
            "TITULO: intencao de busca pouco clara, use como, por que, "
            "o que fazer, erro, plano, checklist, guia ou pergunta honesta"
        )
    for padrao in PROMESSAS_PROIBIDAS_TITULO:
        if re.search(padrao, normalizado):
            erros.append(
                f"TITULO: clickbait ou promessa proibida ('{padrao}'), "
                "curiosidade honesta sem promessa de resultado, dinheiro, "
                "cura ou segredo"
            )
            break
    if "!" in titulo:
        erros.append("TITULO: exclamacao e clickbait, titulo de busca nao grita")
    if re.search(r"\b[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{4,}\b", titulo):
        erros.append("TITULO: palavra em caixa alta e clickbait, escreva normal")
    fortes = [radical(p) for p in palavras if len(p) >= 3 and p not in STOPWORDS_TITULO]
    repetidas = [p for p in set(fortes) if fortes.count(p) >= 3]
    if repetidas:
        erros.append(
            f"TITULO: excesso de palavra-chave, '{repetidas[0]}' repetida "
            "3 ou mais vezes parece spam para o Google"
        )
    # Numero, prazo, plano e checklist so quando o texto entrega.
    corpo_normalizado = normalizar_texto(content_md or "")
    for prazo in re.findall(r"\b\d+\s+(?:dias|semanas|meses|minutos)\b", normalizado):
        if prazo not in corpo_normalizado:
            erros.append(
                f"TITULO: prazo '{prazo}' prometido no titulo e ausente no "
                "corpo, numero so quando o texto entrega de verdade"
            )
    for numero in re.findall(r"\b\d+\b", normalizado):
        if not re.search(r"\b" + numero + r"\b", corpo_normalizado):
            erros.append(
                f"TITULO: numero '{numero}' prometido no titulo e ausente "
                "no corpo, numero so quando o texto entrega de verdade"
            )
    for marcador in ("checklist", "plano de 7 dias", "passo a passo"):
        if marcador in normalizado and marcador not in corpo_normalizado:
            erros.append(
                f"TITULO: '{marcador}' no titulo e ausente no corpo, "
                "titulo precisa corresponder ao conteudo"
            )
    # Resumo reforca a mesma dor sem repetir o titulo palavra por palavra.
    resumo_normalizado = normalizar_texto(excerpt or "").strip()
    if resumo_normalizado and resumo_normalizado == normalizado:
        erros.append("TITULO: resumo igual ao titulo, resumo reforca a dor com outras palavras")
    elif resumo_normalizado:
        if not any(
            re.search(r"\b" + re.escape(termo) + r"\b", resumo_normalizado)
            for termo in TERMOS_DOR_TITULO
        ):
            erros.append(
                "TITULO: resumo sem palavra de dor pesquisavel, resumo "
                "generico nao vende o clique no Google"
            )
        for padrao in PROMESSAS_PROIBIDAS_TITULO:
            if re.search(padrao, resumo_normalizado):
                erros.append(
                    "TITULO: clickbait ou promessa proibida no resumo, "
                    "curiosidade honesta sem promessa de resultado"
                )
                break
        fortes_titulo = set(fortes) - {"como", "aguia"}
        fortes_resumo = {
            radical(p) for p in re.findall(r"[a-z0-9]+", resumo_normalizado)
            if len(p) >= 3 and p not in STOPWORDS_TITULO
        }
        if fortes_titulo and not (fortes_titulo & fortes_resumo):
            erros.append(
                "TITULO: resumo nao reforca a dor do titulo, resumo e "
                "titulo precisam falar da mesma dor sem repetir igual"
            )
    return erros

# Padrão de artigo aprovado pelo Fome em 01/jan/2027, com a regra anti
# repetição de 02/jan/2027, documento versionado em
# docs/padrao-artigo-blog.md. Esta auditoria reprova artigo fora do
# padrão nos itens verificáveis: tamanho, travessão, segmentação,
# formato variado e trava anti repetição contra o blog.ts existente.
def auditar_post(title, excerpt, slug, content_md, tema_principal=None,
                 artigos_existentes=None):
    erros = []
    avisos = []

    erros.extend(auditar_titulo_buscavel(title, excerpt, content_md))

    if not excerpt or len(excerpt) < 80:
        erros.append(f"SEO: resumo ausente ou muito curto ({len(excerpt)} chars; mínimo 80, alvo 80 a 160)")
    elif len(excerpt) > 165:
        erros.append(f"SEO: resumo muito longo ({len(excerpt)} chars; máximo 165)")

    if not slug or not re.match(r'^[a-z0-9-]+$', slug):
        erros.append(f"SEO: slug inválido '{slug}' (apenas letras minúsculas, números e hífens)")

    h1_count = len(re.findall(r'^# .+', content_md, re.MULTILINE))
    if h1_count != 0:
        erros.append(f"SEO: o corpo do artigo não deve conter H1 (encontrado {h1_count}); o título é o H1")

    h2_count = len(re.findall(r'^## .+', content_md, re.MULTILINE))
    if h2_count < 5 or h2_count > 8:
        erros.append(f"SEO: subtítulos H2 fora do padrão ({h2_count}; de 5 a 8 H2 fortes por artigo, formato gira)")

    if "—" in (title + excerpt + content_md) or "–" in (title + excerpt + content_md):
        erros.append("QUALIDADE: travessão proibido pelo Fome, reescrever com vírgula, ponto ou dois pontos")

    lower_content = content_md.lower()
    # Formato gira (regra de 02/jan/2027): nem todo artigo tem passo a
    # passo, erros comuns e perguntas frequentes. Nenhuma dessas secoes e
    # obrigatoria sozinha. O artigo precisa de pelo menos um elemento
    # pratico do formato sorteado, entre os marcadores abaixo.
    marcadores_praticos = [
        "passo a passo", "erros comuns", "perguntas frequentes", "checklist",
        "plano de hoje", "o que fazer hoje", "plano de 7 dias",
        "plano de sete dias", "diagnóstico", "antes e depois",
        "resumo do caminho", "próximo passo", "regra se então",
        "regras se então",
    ]
    if not any(marcador in lower_content for marcador in marcadores_praticos):
        erros.append(
            "ESTRUTURA: nenhum elemento prático do formato (passo a passo, "
            "erros comuns, perguntas frequentes, checklist, plano de hoje, "
            "plano de 7 dias, diagnóstico ou próximo passo)"
        )

    if re.search(r'Mentalidade de Água|\bA Água\b|\bda Água\b', title + " " + content_md):
        erros.append("QUALIDADE: 'Água' no lugar de 'Águia' em contexto de marca, corrigir para Águia")

    # Segmentação ajustada em 01/jan/2027 apos comparacao visual pedida
    # pelo Fome e relaxada em 02/jan/2027 para o formato girar: de 5 a 8
    # H2 fortes, H3 so quando a secao tem subdivisao real. Sem minimo de
    # H3, o respiro vem da tipografia da pagina, nao de subtitulo a mais.
    h3_count = len(re.findall(r'^### .+', content_md, re.MULTILINE))

    if re.search(r'^#### ', content_md, re.MULTILINE):
        erros.append("SEO: uso de H4 (####) não permitido; use somente H2 (##) e H3 (###)")

    chunks = re.split(r'\n#{2,3} ', content_md)
    long_chunks = [c for c in chunks if len(c.split()) > 450]
    if long_chunks:
        erros.append(f"SEGMENTAÇÃO: {len(long_chunks)} trecho(s) com mais de 450 palavras sem subtítulo, de 5 a 8 H2 fortes por artigo")

    keyword_lower = title.lower()
    first_paragraph = " ".join(content_md.split("\n")[:8]).lower()
    if not any(word in first_paragraph for word in keyword_lower.split()[:3]):
        avisos.append("SEO: tema principal não detectado nos primeiros parágrafos")

    word_count = len(content_md.split())
    if word_count < 2000:
        erros.append(f"QUALIDADE: artigo muito curto ({word_count} palavras; mínimo 2.000)")

    if re.search(r'\[INSERIR\]|\[TODO\]|\[texto aqui\]|\[PLACEHOLDER\]', content_md, re.IGNORECASE):
        erros.append("QUALIDADE: texto contém placeholders não substituídos")

    # Vazamento de prompt: instrução interna de geração nunca publica.
    leak_patterns = [
        r'preciso (refinar|reescrever|revisar|entregar|gerar)',
        r'vou (reescrever|gerar|apresentar|harmonizar|refinar)',
        r'texto final tenha \d+ palavras',
        r'contagem de palavras',
        r'entregar somente (o )?artigo',
        r'como resposta não pode explicar',
        r'seccoes with|no ###',
        r'deixe-me contar',
        r'palavra-chave|público-alvo|anti[- ]?ia|detector de ia',
        r'\bprompt\b',
    ]
    for pat in leak_patterns:
        if re.search(pat, content_md, re.IGNORECASE):
            erros.append(f"QUALIDADE: vazamento de prompt no artigo ('{pat}'), reescrever sem meta texto")
            break

    if not re.search(r'^## ', content_md, re.MULTILINE):
        erros.append("QUALIDADE: nenhuma seção com subtítulo H2 encontrada")

    paragraphs = [p.strip() for p in re.split(r'\n{2,}', content_md) if p.strip() and not p.strip().startswith('#')]
    text_paragraphs = [p for p in paragraphs if not re.match(r'(\d+\.|[-*])\s', p)]
    long_paragraphs = [p[:80] for p in text_paragraphs if len(p.split()) > 80]
    if long_paragraphs:
        erros.append(f"SEGMENTAÇÃO: {len(long_paragraphs)} parágrafo(s) com mais de 80 palavras, parágrafos de 35 a 60 palavras")
    many_sentences = [p[:80] for p in text_paragraphs if len(re.split(r'(?<=[.!?])\s+', p)) > 4]
    if many_sentences:
        erros.append(f"SEGMENTAÇÃO: {len(many_sentences)} parágrafo(s) com mais de 4 frases, quebre em parágrafos curtos")

    sentences = re.split(r'(?<=[.!?])\s+', content_md)
    sentence_texts = [s.strip().lower()[:80] for s in sentences if len(s.strip()) > 40]
    if len(sentence_texts) != len(set(sentence_texts)):
        erros.append("QUALIDADE: frases duplicadas detectadas no artigo")

    cta_patterns = [
        r'conheça o código águia', r'acesse o site', r'clique aqui para comprar',
        r'compre agora', r'<!--CTA_FINAL-->', r'quero acessar',
        r'o ponto de partida está aqui',
        r'se a águia está dentro de você',
        r'está na hora de libertá-la',
    ]
    for pat in cta_patterns:
        if re.search(pat, content_md, re.IGNORECASE):
            erros.append(
                f"QUALIDADE: chamada comercial no corpo do artigo ('{pat}'), "
                "bloco antigo de venda 'O Ponto de Partida Está Aqui' fora do "
                "conteúdo, oferta só no template"
            )
            break

    bullet_count = len(re.findall(r'^[\*\-] .+', content_md, re.MULTILINE))

    empty_heading = re.search(r'^## .+\n+(## |\Z)', content_md, re.MULTILINE)
    if empty_heading:
        erros.append("FORMATAÇÃO: subtítulo H2 sem conteúdo logo abaixo")

    lines = content_md.splitlines()
    for i, line in enumerate(lines):
        if line.strip().startswith("## ") and i + 1 < len(lines):
            next_line = lines[i + 1].strip()
            if next_line == "" and i + 2 < len(lines) and lines[i + 2].strip().startswith("##"):
                erros.append(f"FORMATAÇÃO: H2 seguido imediatamente de outro H2 sem texto entre eles (linha {i+1})")
                break

    if re.search(r'\*\*\*|___', content_md):
        avisos.append("FORMATAÇÃO: uso de negrito+itálico combinado (***), prefira apenas **negrito**")

    if word_count > 3000:
        erros.append(
            f"QUALIDADE: artigo longo demais ({word_count} palavras; "
            "ideal 2.200 a 2.600, teto 3.000 para nao diluir a dor)"
        )

    # Exemplo pratico hipotetico e passo de hoje sao obrigatorios em
    # todo formato, nao so quando o formato sorteado pede.
    if "exemplo" not in lower_content:
        erros.append(
            "ESTRUTURA: sem exemplo prático hipotético nomeado, "
            "artigo de dor precisa mostrar a cena aplicada"
        )
    if "hoje" not in lower_content:
        erros.append(
            "ESTRUTURA: sem passo executável hoje sem comprar, "
            "leitor precisa sair com acao do dia"
        )

    # Promessa proibida e depoimento inventado tambem no corpo, nao
    # so no titulo.
    corpo_normalizado = normalizar_texto(content_md)
    promessas_corpo = [
        r"dinheiro (facil|rapido)", r"fique rico", r"enriqueca",
        r"resultado garantido", r"sem esforco nenhum",
        r"da noite para o dia voce", r"cure sua", r"cura da ansiedade",
        r"renda garantida", r"ganho garantido",
    ]
    for pat in promessas_corpo:
        if re.search(pat, corpo_normalizado):
            erros.append(
                f"QUALIDADE: promessa proibida no corpo ('{pat}'), "
                "sem promessa de resultado, dinheiro ou cura"
            )
            break
    if re.search(r"meu aluno|minha aluna|depoimento de|relato de um leitor|um cliente meu", corpo_normalizado):
        erros.append(
            "QUALIDADE: depoimento ou aluno citado no corpo, prova "
            "inventada proibida, exemplo sempre hipotetico"
        )

    # FAQ so quando o tema pede, com 3 a 5 perguntas reais.
    if "perguntas frequentes" in lower_content:
        perguntas = len(re.findall(r"^### .+\?\s*$", content_md, re.MULTILINE))
        if perguntas < 3 or perguntas > 5:
            erros.append(
                f"ESTRUTURA: perguntas frequentes com {perguntas} perguntas "
                "(de 3 a 5 perguntas reais de busca, ou nenhuma FAQ)"
            )

    # Links internos: pelo menos 2 contextuais para pilares
    # indexaveis, nenhum para pagina redirecionada, quebrada ou para
    # o proprio artigo. Destino conferido na fonte antes de publicar.
    links_internos = re.findall(r"\]\(/blog/([a-z0-9-]+)\)", content_md)
    artigos_base = artigos_existentes
    if artigos_base is None:
        artigos_base = ler_artigos_existentes()
    slugs_base = {a.get("slug", "") for a in artigos_base}
    redirecionados = ler_slugs_redirecionados()
    links_validos = []
    for destino in links_internos:
        if destino == slug:
            erros.append("LINKS: artigo linka para ele mesmo, link interno e para pilar relacionado")
        elif destino in redirecionados:
            erros.append(
                f"LINKS: link interno para pagina redirecionada (/blog/{destino}), "
                "aponte direto para o pilar indexavel"
            )
        elif destino not in slugs_base:
            erros.append(
                f"LINKS: link interno quebrado (/blog/{destino} nao existe no blog)"
            )
        elif destino not in links_validos:
            links_validos.append(destino)
    if len(links_validos) < 2:
        erros.append(
            f"LINKS: apenas {len(links_validos)} link(s) interno(s) valido(s) "
            "para pilar indexavel (minimo 2, alvo 2 a 3 contextuais)"
        )

    erros.extend(auditar_anti_repeticao(
        title, tema_principal, artigos_existentes,
        content_md=content_md, slug_novo=slug,
    ))

    aprovado = len(erros) == 0
    score = max(0, 100 - len(erros) * 12 - len(avisos) * 3)

    return {
        "aprovado": aprovado,
        "score": score,
        "erros": erros,
        "avisos": avisos,
        "palavras": word_count,
        "h2_count": h2_count,
    }


# ──────────────────────────────────────────────────────────────────────────────
# PROMPT MESTRE
# ──────────────────────────────────────────────────────────────────────────────

def montar_prompt(tema_desc, angulo, sensacao, tema_chave=None, tentativa_auditoria=1,
                  erros_anteriores=None, formato_artigo=None, forma_titulo=None,
                  permitir_aguia_titulo=False, permitir_comecar_a_aguia=False,
                  pilares=None):
    correcoes_bloco = ""
    if erros_anteriores:
        lista_erros = "\n".join(f"- {e}" for e in erros_anteriores)
        correcoes_bloco = f"""
---

## ATENÇÃO. CORREÇÕES OBRIGATÓRIAS (tentativa {tentativa_auditoria}/15)

O texto anterior foi REPROVADO na auditoria automática pelos seguintes motivos:

{lista_erros}

Você DEVE corrigir TODOS esses problemas no novo texto.
Não repita os erros anteriores. Reescreva o artigo do zero com essas correções.
Se a reprovação foi título gêmeo, tema pausado, tema com 15 ou mais
artigos, cota de dor prática ou teto de águia no título, troque o título
e o enfoque, não só palavras soltas.

---
"""

    if permitir_comecar_a_aguia:
        regra_aguia_titulo = (
            "Neste artigo, águia no título está dentro do teto e pode começar "
            "com A Águia, mas só se o título continuar nascendo da busca. "
            "Prefira título de dor prática mesmo assim."
        )
    elif permitir_aguia_titulo:
        regra_aguia_titulo = (
            "Neste artigo, águia pode aparecer no título dentro do teto de "
            "2 em cada 10, mas NÃO comece o título com A Águia. Prefira "
            "título de dor prática sem águia."
        )
    else:
        regra_aguia_titulo = (
            "Neste artigo, PROIBIDO águia no título e proibido começar com "
            "A Águia. O teto é de no máximo 2 títulos com águia em cada 10 "
            "e no máximo 1 começando com A Águia."
        )

    _banco = BANCO_TEMAS_DOR.get(tema_canonico(tema_chave or ""), {})
    buscas_texto = ", ".join(f'"{b}"' for b in _banco.get("buscas", [])) or "busca de dor pratica do tema"
    formato_texto = formato_artigo or (
        "história e sistema: cena concreta, problema, virada, sistema "
        "explicado, exemplo prático, plano de hoje e conclusão"
    )
    forma_texto = forma_titulo or "como"
    pilares = pilares or []
    links_texto = "\n".join(
        f'- [{pil["title"]}](/blog/{pil["slug"]})' for pil in pilares
    ) or "- nenhum pilar validado, auditoria reprova sem link interno"

    return f"""# Prompt Mestre. Gerador de Artigos | O Código Águia

Você é um **redator especializado em comportamento, hábitos, disciplina prática e execução**, escrevendo EXCLUSIVAMENTE em português do Brasil.

Sua missão é produzir artigos de **dor prática pesquisável, focado na dor sempre**, que respondem o que a pessoa digita no Google quando trava: procrastinação, constância, hábito, rotina da manhã e da noite, celular e redes sociais, sono, dívida e organização do dinheiro, foco no trabalho e nos estudos, disciplina no treino, preguiça, autossabotagem, comparação, organização do dia e da semana, recomeço, dizer não, solidão produtiva, ansiedade leve do dia a dia só em comportamento e rotina, e renda no digital com pé no chão. A águia é metáfora secundária no corpo quando ajuda a enxergar, nunca molde de título nem tema disfarçado.

ATENÇÃO: Responda APENAS com o artigo finalizado. Não explique o processo. Não informe o tema ou ângulo escolhido. Não escreva observações antes ou depois. Não escreva CTA. O texto deve estar pronto para publicação diretamente no site.
{correcoes_bloco}
---

TEMA DO ARTIGO: {tema_desc}

BUSCAS PROVÁVEIS DESTE TEMA, título nasce daqui: {buscas_texto}

ÂNGULO NARRATIVO: {angulo}

FORMATO DESTE ARTIGO: {formato_texto}

FORMA DO TÍTULO DESTE ARTIGO: {forma_texto}

SENSAÇÃO QUE O LEITOR DEVE SENTIR AO TERMINAR: "{sensacao}"

---

## 1. REGRA ANTI REPETIÇÃO, OBRIGATÓRIA

- **Tema pausado:** nada de artigo novo de visão, atenção, liberdade, ambiente ou silêncio como tema principal, até os pilares práticos existirem. Se o tema acima for prático, não desvie o título nem o enfoque para esses assuntos.
- **Focado na dor sempre:** pelo menos 6 de cada 10 artigos novos são de dor prática pesquisável, mirando 10 de 10 enquanto houver tema livre no banco de temas de dor. Sem promessa de resultado, dinheiro, cura ou diagnóstico. Ansiedade só comportamento e rotina, sem diagnóstico nem tratamento. Renda no digital só habilidade, constância e execução, sem promessa de ganho.
- **Título nasce da busca, focado na dor sempre:** o Google monta o título do resultado de várias fontes, title, H1, og:title e texto da página, e pode reescrever título vago, repetido ou que não reflete o conteúdo. Título buscável e clicável é descritivo, conciso, único e corresponde ao corpo. Palavra de dor nas primeiras 8 palavras, intenção clara com como, por que, o que fazer, erro, plano, checklist, guia ou pergunta honesta, especificidade concreta de situação, e número ou prazo só quando o texto entrega de verdade. Curiosidade honesta, sem clickbait, sem segredo, truque, milagre, promessa de resultado, dinheiro, cura ou prazo de transformação, sem exclamação e sem caixa alta. Entre 28 e 62 caracteres, ideal de 38 a 58, porque a página acrescenta a marca ao title e o Google corta o título para caber no celular. Marca águia fora do título na maioria das vezes, dentro do teto abaixo. Um título por intenção, nada de título gêmeo. Resumo reforça a mesma dor com outras palavras, sem repetir o título. Neste artigo, use a forma indicada acima: {forma_texto}. Exemplos bons: "Como parar de procrastinar mesmo sabendo o que fazer", "Celular roubando seu foco? 5 ajustes para hoje", "Como ter constância quando a motivação some". Exemplos ruins: "A Águia e o Silêncio das Dificuldades", "O segredo para nunca mais procrastinar", "Mentalidade de Águia: o voo da prosperidade".
- **Teto de águia no título:** {regra_aguia_titulo}
- **Nada de título gêmeo:** título que compartilha metade ou mais das palavras fortes do título menor com artigo já publicado, com pelo menos 3 palavras além de águia, é reprovado na auditoria. Plural e sinônimo não disfarçam. Título novo precisa de dor, situação ou promessa de leitura diferentes, não sinônimo do mesmo título.
- **Nada de texto gêmeo:** corpo com similaridade de vocabulário de 0,35 ou mais com artigo já publicado é reprovado, mesmo com título novo. Dor, situação e mecanismo precisam ser outros.
- **Tema saturado não repete:** tema que já aparece em 15 ou mais artigos no blog é reprovado. Aprofunde a dor específica deste tema, sem voltar ao tema genérico de sempre.

---

## 2. CONCEITO, SEM MOLDE

O leitor chega com um problema concreto do dia. O artigo nomeia a dor, explica o mecanismo e entrega o que fazer hoje, sem depender de motivação.

A **Mentalidade de Águia** pode aparecer como metáfora breve no corpo, ligada à execução. Não transforme o artigo em texto sobre visão, liberdade, ambiente ou silêncio, e não use a águia como justificativa científica.

---

## 3. FORMATO QUE GIRA

Siga o formato deste artigo indicado acima: **{formato_texto}**.

Nem todo artigo tem passo a passo, erros comuns e perguntas frequentes ao mesmo tempo. Use só os elementos do formato sorteado, com abertura curta de cena concreta, problema nomeado sem rodeio, virada, desenvolvimento, exemplo prático hipotético e conclusão com próximo passo concreto.

---

## 4. REGRAS OBRIGATÓRIAS DE FORMATAÇÃO

- Mínimo de **2.000 palavras** de corpo (ideal: entre 2.200 e 2.600). Artigo abaixo de 2.000 palavras é reprovado automaticamente e regenerado
- De **5 a 8 seções principais** com títulos usando `##`, conforme o formato sorteado. Subseção `###` só quando a seção tiver subdivisão real, sem mínimo de H3. Nunca `####`
- **Segmentação obrigatória, texto nunca solto nem picotado:** subtítulo forte diz o que aquela parte resolve. Nenhum trecho acima de 450 palavras sem subtítulo
- **Parágrafos de 35 a 60 palavras**, de 2 a 4 frases, no máximo 80 palavras cada, separados por linha em branco. Frase de impacto sozinha com parcimônia. Regra e passo a passo, quando o formato pede, em lista numerada
- Erros comuns, quando o formato pede, em lista com marcadores ou subseções curtas. Perguntas frequentes, quando o formato pede, com 3 a 5 perguntas reais de busca daquele tema, cada uma como subtítulo `###` com resposta curta, nunca pergunta genérica repetida
- **ZERO H1 no corpo**, o título já é o H1; o corpo começa direto com `##`
- **PROIBIDO travessão em qualquer parte do texto, título e resumo.** Use vírgula, ponto ou dois pontos no lugar
- Exemplos práticos sempre hipotéticos e apresentados como exemplo, nunca como depoimento, aluno ou resultado real
- Nunca prometa resultado, renda ou prazo de transformação
- Uso estratégico de **negrito**
- Introdução forte no início
- Conclusão memorável no final
- Português do Brasil

---

## 5. LINKS INTERNOS OBRIGATÓRIOS

Inclua de 2 a 3 links internos contextuais, dentro de frases do corpo, exatamente para estes pilares validados do tema, usando o texto âncora indicado ou variação curta com a dor:

{links_texto}

Nunca invente slug, nunca linke outro artigo fora desta lista e nunca linke o próprio artigo. Link solto no fim sem contexto não conta: a frase precisa fazer sentido para quem lê.

Todo artigo, em qualquer formato, tem abertura com cena concreta da dor, um **exemplo prático hipotético** nomeado como exemplo, sem depoimento, aluno ou resultado real, e um **passo executável hoje sem comprar**. Resumo com palavra de dor do tema, reforçando a mesma dor do título com outras palavras, entre 80 e 160 caracteres, sem clickbait nem promessa.

---

## 6. REGRA ABSOLUTA SOBRE CTA

**NÃO ESCREVA CTA NO ARTIGO.**
**NÃO ESCREVA CHAMADA PARA COMPRA.**
**NÃO ESCREVA LINK COMERCIAL.**
**NÃO ESCREVA "CONHEÇA O CÓDIGO ÁGUIA".**
**NÃO ESCREVA O BLOCO ANTIGO DE VENDA "O PONTO DE PARTIDA ESTÁ AQUI".**

O texto deve terminar na conclusão editorial. A oferta é inserida pelo template do artigo, fora do conteúdo.

---

## 7. ESTILO

Texto: **direto, humano, claro, prático e natural**, com cena concreta e instrução aplicável.

Evite: clichês, frases motivacionais vazias, exageros, promessas de transformação instantânea, linguagem corporativa, repetição, excesso de exclamações, linguagem típica de IA.

Não comece o texto com aberturas genéricas como:
- "Nos dias de hoje..."
- "Todos nós sabemos que..."
- "Você já parou para pensar..."

---

## 8. FORMATO DE SAÍDA

Entregue somente o artigo. Sem texto adicional antes ou depois.

Linha 1: # Título do Artigo (título de dor entre 28 e 62 caracteres, ideal de 38 a 58, palavra de dor nas primeiras 8 palavras, na forma indicada: {forma_texto})
Linha 2: RESUMO: resumo com entre 80 e 160 caracteres
Linha 3 em diante: o artigo completo (corpo sem nenhum H1)
"""


# ──────────────────────────────────────────────────────────────────────────────
# FUNÇÃO DE CHAMADA À API
# ──────────────────────────────────────────────────────────────────────────────

def chamar_api(prompt_text, tentativa_geracao):
    print(f"\n── Loop 1 | Tentativa de geração {tentativa_geracao}/{MAX_GENERATION_ATTEMPTS} ──")

    model = MODELS[(tentativa_geracao - 1) % len(MODELS)]
    print(f"Modelo selecionado: {model}")

    payload = json.dumps({
        "model": model,
        "messages": [{"role": "user", "content": prompt_text}],
        "temperature": 0.8,
        "max_tokens": 9000
    }).encode()

    req = urllib.request.Request(
        "https://openrouter.ai/api/v1/chat/completions",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://ocodigoaguia.com.br",
            "X-Title": "O Codigo Aguia Blog"
        }
    )

    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read())
            if "error" in data:
                err_msg = data["error"].get("message", str(data["error"]))
                print(f"Erro retornado pela API [{model}]: {err_msg}")
                return None
            text = data.get("choices", [{}])[0].get("message", {}).get("content", "").strip()
            model_used = data.get("model", model)
            print(f"Modelo respondeu: {model_used} | Chars: {len(text)}")
            return text
    except Exception as e:
        print(f"Erro na API [{model}] (tentativa {tentativa_geracao}): {e}")
        return None


# ──────────────────────────────────────────────────────────────────────────────
# FUNÇÃO DE PARSING
# ──────────────────────────────────────────────────────────────────────────────

def parsear_artigo(article_text):
    lines = article_text.strip().splitlines()
    title = ""
    excerpt = ""
    content_lines = []

    for line in lines:
        stripped = line.strip()
        if not title and stripped.startswith("# "):
            title = stripped[2:].strip()
            continue
        if not excerpt and stripped.startswith("RESUMO:"):
            excerpt = stripped[7:].strip()
            continue
        content_lines.append(line)

    content_md = "\n".join(content_lines).strip()

    if not title:
        for line in content_lines:
            if line.strip().startswith("## "):
                title = line.strip()[3:].strip()
                break
    if not title:
        # Sem titulo de dor nao nasce artigo: vazio reprova na
        # auditoria e regenera, nunca titulo de marca de reserva.
        title = ""

    if not excerpt:
        for line in content_lines:
            clean = line.strip()
            if len(clean) > 80 and not clean.startswith("#"):
                excerpt = re.sub(r"\*\*|\[.*?\]\(.*?\)", "", clean)[:200].strip()
                break

    return title, excerpt, content_md


# ──────────────────────────────────────────────────────────────────────────────
# LOOP DUPLO
# ──────────────────────────────────────────────────────────────────────────────

print(f"\n{'='*60}")
print(f"INICIANDO GERAÇÃO DE POST | {timestamp}")
print(f"Tema: {tema_desc} | Período: {period}")
print(f"Formato: {formato_artigo} | Forma do título: {forma_titulo}")
print(f"Modelos disponíveis: {', '.join(MODELS)}")
print(f"{'='*60}")

article_text_final = None
title_final = ""
excerpt_final = ""
content_md_final = ""
slug_final = ""
audit_result = None

for tentativa_auditoria in range(1, MAX_AUDIT_ATTEMPTS + 1):
    print(f"\n{'─'*50}")
    print(f"LOOP 2 | Ciclo de auditoria {tentativa_auditoria}/{MAX_AUDIT_ATTEMPTS}")
    print(f"{'─'*50}")

    erros_auditoria_anterior = audit_result["erros"] if audit_result else None
    prompt_atual = montar_prompt(
        tema_desc, angulo, sensacao, tema_chave=image_key,
        tentativa_auditoria=tentativa_auditoria,
        erros_anteriores=erros_auditoria_anterior,
        formato_artigo=formato_artigo,
        forma_titulo=forma_titulo,
        permitir_aguia_titulo=permitir_aguia_titulo,
        permitir_comecar_a_aguia=permitir_comecar_a_aguia,
        pilares=selecionar_pilares(image_key, artigos_existentes)
    )

    article_text_raw = None
    for tentativa_geracao in range(1, MAX_GENERATION_ATTEMPTS + 1):
        raw = chamar_api(prompt_atual, tentativa_geracao)

        if raw and len(raw) >= 500:
            article_text_raw = raw
            print(f"✓ Geração bem-sucedida na tentativa {tentativa_geracao}")
            break
        else:
            chars = len(raw) if raw else 0
            print(f"✗ Tentativa {tentativa_geracao} falhou (resposta: {chars} chars). Retentando...")

    if not article_text_raw:
        print(f"\n✗ LOOP 1 ESGOTADO: não foi possível gerar texto após {MAX_GENERATION_ATTEMPTS} tentativas.")
        print("Abortando execução.")
        sys.exit(1)

    title_final, excerpt_final, content_md_final = parsear_artigo(article_text_raw)
    slug_final = slugify(title_final)
    if not slug_final:
        slug_final = f"post-{timestamp}"

    print(f"\nTexto gerado:")
    print(f"  Título  : {title_final}")
    print(f"  Slug    : {slug_final}")
    print(f"  Resumo  : {excerpt_final[:80]}...")
    print(f"  Palavras: {len(content_md_final.split())}")

    audit_result = auditar_post(
        title_final, excerpt_final, slug_final, content_md_final,
        tema_principal=image_key, artigos_existentes=artigos_existentes
    )

    print(f"\n{'─'*40}")
    print(f"RESULTADO DA AUDITORIA, ciclo {tentativa_auditoria}")
    print(f"  Score   : {audit_result['score']}/100")
    print(f"  Palavras: {audit_result['palavras']}")
    print(f"  H2      : {audit_result['h2_count']}")
    print(f"  Status  : {'✓ APROVADO' if audit_result['aprovado'] else '✗ REPROVADO'}")

    if audit_result["erros"]:
        print(f"  Erros ({len(audit_result['erros'])}):")
        for e in audit_result["erros"]:
            print(f"    ✗ {e}")

    if audit_result["avisos"]:
        print(f"  Avisos ({len(audit_result['avisos'])}):")
        for a in audit_result["avisos"]:
            print(f"    ⚠ {a}")

    if audit_result["aprovado"]:
        print(f"\n✓ AUDITORIA APROVADA no ciclo {tentativa_auditoria}/{MAX_AUDIT_ATTEMPTS}")
        article_text_final = article_text_raw
        break
    else:
        if tentativa_auditoria < MAX_AUDIT_ATTEMPTS:
            print(f"\n✗ Texto reprovado. Descartando e recriando do zero (próximo ciclo: {tentativa_auditoria + 1})...")
        else:
            print(f"\n✗ LOOP 2 ESGOTADO: texto reprovado em todos os {MAX_AUDIT_ATTEMPTS} ciclos de auditoria.")
            print("Abortando execução sem publicar.")
            sys.exit(1)

if not article_text_final or not audit_result or not audit_result["aprovado"]:
    print("Erro interno: texto não aprovado chegou à fase de publicação. Abortando.")
    sys.exit(1)

# Sem bloco de venda no conteudo: o bloco antigo 'O Ponto de Partida
# Está Aqui' foi removido e a oferta vive no template do artigo.

reading_time = max(1, round(len(content_md_final.split()) / 200))

print(f"\n{'='*60}")
print(f"POST APROVADO. Publicando...")
print(f"  Título  : {title_final}")
print(f"  Slug    : {slug_final}")
print(f"  Leitura : {reading_time} min")
print(f"  Score   : {audit_result['score']}/100")
print(f"{'='*60}")

# ── IMAGEM ────────────────────────────────────────────────────────────────────────────
print(f"Buscando imagem Unsplash para: {image_key}")
cover_image = buscar_imagem_unsplash(image_key)

# ── INJETAR EM blog.ts ───────────────────────────────────────────────────────────────────────

def escape_backtick(s):
    s = s.replace("\\", "\\\\")
    s = s.replace("`", "\\`")
    s = s.replace("${", "\\${")
    return s

def ts_string(s):
    return "`" + escape_backtick(s) + "`"

def ts_string_simple(s):
    s = s.replace("\\", "\\\\").replace('"', '\\"')
    return '"' + s + '"'

def ts_array(lst):
    items = ", ".join(ts_string_simple(x) for x in lst)
    return f"[{items}]"

new_post_block = f"""  {{
    id: {ts_string_simple(slug_final)},
    slug: {ts_string_simple(slug_final)},
    title: {ts_string_simple(title_final)},
    excerpt: {ts_string_simple(excerpt_final[:300])},
    date: {ts_string_simple(today)},
    readingTime: {reading_time},
    category: {ts_string_simple(category)},
    coverImage: {ts_string_simple(cover_image)},
    tags: {ts_array(tags)},
    featured: false,
    content: {ts_string(content_md_final)},
  }},"""

with open(BLOG_TS_PATH, "r", encoding="utf-8") as f:
    blog_ts = f.read()

if f'slug: "{slug_final}"' in blog_ts or f"slug: '{slug_final}'" in blog_ts:
    print(f"Slug '{slug_final}' já existe em blog.ts. Abortando para evitar duplicata.")
    sys.exit(0)

ARRAY_OPEN_MARKER = "const staticPosts: BlogPost[] = ["
insert_pos = blog_ts.find(ARRAY_OPEN_MARKER)

if insert_pos == -1:
    print("ERRO: Não encontrou 'const staticPosts: BlogPost[] = [' em blog.ts")
    sys.exit(1)

after_bracket = insert_pos + len(ARRAY_OPEN_MARKER)
updated_ts = blog_ts[:after_bracket] + "\n" + new_post_block + "\n" + blog_ts[after_bracket:]

with open(BLOG_TS_PATH, "w", encoding="utf-8") as f:
    f.write(updated_ts)

print(f"Post injetado NO TOPO de {BLOG_TS_PATH}")
print(f"Slug: {slug_final} | Leitura: {reading_time} min | {len(content_md_final.split())} palavras")
print(f"Imagem: {cover_image[:100]}")

# ── SITEMAP ────────────────────────────────────────────────────────────────────────────

post_url = f"{BASE_URL}/blog/{slug_final}"

new_url_entry = f"""  <url>
    <loc>{post_url}</loc>
    <lastmod>{today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>"""

try:
    with open(SITEMAP_PATH, "r", encoding="utf-8") as f:
        sitemap_content = f.read()

    if post_url in sitemap_content:
        print(f"URL '{post_url}' já existe no sitemap. Nenhuma alteração feita.")
    else:
        blog_entry_marker = f"<loc>{BASE_URL}/blog</loc>"
        blog_entry_pos = sitemap_content.find(blog_entry_marker)

        if blog_entry_pos != -1:
            close_tag_pos = sitemap_content.find("</url>", blog_entry_pos)
            if close_tag_pos != -1:
                insert_after = close_tag_pos + len("</url>")
                updated_sitemap = (
                    sitemap_content[:insert_after]
                    + "\n"
                    + new_url_entry
                    + sitemap_content[insert_after:]
                )
            else:
                updated_sitemap = sitemap_content.replace(
                    "</urlset>", new_url_entry + "\n</urlset>"
                )
        else:
            updated_sitemap = sitemap_content.replace(
                "</urlset>", new_url_entry + "\n</urlset>"
            )

        with open(SITEMAP_PATH, "w", encoding="utf-8") as f:
            f.write(updated_sitemap)

        print(f"Sitemap atualizado: {post_url} adicionado em {SITEMAP_PATH}")

except FileNotFoundError:
    print(f"AVISO: {SITEMAP_PATH} não encontrado. Sitemap não atualizado.")
except Exception as e:
    print(f"AVISO: Erro ao atualizar sitemap: {e}. Post foi gerado normalmente.")
