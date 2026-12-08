export interface ArticleQuestion {
  question: string;
  answer: string;
}

export interface ArticleSection {
  title: string;
  /**
   * Cada item é um bloco de leitura (uma "página" do baú).
   * Dentro de um bloco, cada linha é um parágrafo do texto original.
   * Linhas iniciadas por "# " são subtítulos do texto original.
   */
  paragraphs: string[];
  questions: ArticleQuestion[];
  /** Palavras-chave (minúsculas) para responder dúvidas digitadas. */
  keywords: Record<string, string>;
}

// Liga cada palavra-chave à resposta da pergunta (por índice) da mesma seção.
function linkKeywords(questions: ArticleQuestion[], map: Record<string, number>): Record<string, string> {
  return Object.fromEntries(Object.entries(map).map(([keyword, index]) => [keyword, questions[index].answer]));
}

function section(
  title: string,
  paragraphs: string[],
  questions: ArticleQuestion[],
  keywordMap: Record<string, number>,
): ArticleSection {
  return { title, paragraphs, questions, keywords: linkKeywords(questions, keywordMap) };
}

// "A TEORIA DA INTERNET MORTA" — texto integral dividido em 10 partes, uma por baú.
export const articleData: ArticleSection[] = [
  // ───────────────────────── Baú 1 ─────────────────────────
  section(
    'A teoria da internet morta',
    [
      `# A TEORIA DA INTERNET MORTA\nA teoria que explica que a internet que conhecemos já morreu faz tempo, mas aqui com um fork meu que pode te ajudar a compreender isso.`,
      `Essa teoria não fui eu que criei. Ela começa lá em 2021, em um fórum chamado AgoraRoad, pelo usuário com o pseudônimo IlluminatiPirate.1 (o cara é Zika)\nO título verdadeiro é: “A teoria da internet morta, a maior parte da internet é falsa.”`,
      `Eu não quero que esse texto seja mais do mesmo, porque, de fato, em essência, ele não é. Ao discorrer sobre o assunto, eu não vou falar sobre os malefícios das redes sociais, sobre o tempo que passamos olhando pra tela e blá blá blá... foda-se essa merda.\nEsse texto não se trata disso, nem de longe, então me acompanhe.`,
    ],
    [
      {
        question: 'Quem criou a teoria da internet morta?',
        answer: `O texto diz que quem escreve não criou a teoria. Ela começa lá em 2021, em um fórum chamado AgoraRoad, pelo usuário com o pseudônimo IlluminatiPirate.`,
      },
      {
        question: 'Qual é o título verdadeiro do texto original?',
        answer: `O título verdadeiro é: “A teoria da internet morta, a maior parte da internet é falsa.”`,
      },
      {
        question: 'Sobre o que este texto não vai falar?',
        answer: `O autor diz que não vai falar sobre os malefícios das redes sociais, nem sobre o tempo que passamos olhando pra tela. Segundo ele, esse texto não se trata disso, nem de longe.`,
      },
    ],
    {
      agoraroad: 0, illuminati: 0, criou: 0, criador: 0, '2021': 0,
      título: 1, titulo: 1, original: 1,
      malefício: 2, malefic: 2, tela: 2,
    },
  ),

  // ───────────────────────── Baú 2 ─────────────────────────
  section(
    'Nascida na guerra',
    [
      `Primeiro, antes de tudo: você sabe, ou deveria saber, que a internet foi criada em um contexto de GUERRA, certo? Não sabe? Porra, então vou explicar rapidinho pra você, meu pequeno ignorante.\nO rascunho da internet que conhecemos hoje começou lá em 1960, durante a Guerra Fria. Porque os EUA tinham medo que a União Soviética os atacasse e pudesse destruir os sistemas de comunicação do país.`,
      `Tendo em vista que era provável isso realmente acontecer, os caras eram ligeiros.\nEntão os EUA criaram uma rede descentralizada que não dependesse de um único ponto, caso ele fosse destruído em um ataque direcionado. Mantendo assim a comunicação funcionando mesmo sob ataque inimigo.`,
      `Resumo: os EUA estavam com medo dos soviéticos destruírem a porra toda com um ataque surpresa, levando embora até os meios que a tropa usava pra se comunicar e organizar uma defesa. Aí os americanos tiveram a ideia de: em vez do ponto de comunicação com o exército ficar em somente um lugar, podendo ser destruído rapidamente, decidiram espalhar a porra toda pra que, se alguém atacar um, ainda tenha um monte de ponto de comunicação pra eles não comer poeira.\nEntendeu agora?`,
    ],
    [
      {
        question: 'Quando e por que a internet começou?',
        answer: `O rascunho da internet que conhecemos hoje começou lá em 1960, durante a Guerra Fria, porque os EUA tinham medo que a União Soviética os atacasse e pudesse destruir os sistemas de comunicação do país.`,
      },
      {
        question: 'O que os EUA criaram para se proteger?',
        answer: `Os EUA criaram uma rede descentralizada que não dependesse de um único ponto, caso ele fosse destruído em um ataque direcionado, mantendo assim a comunicação funcionando mesmo sob ataque inimigo.`,
      },
      {
        question: 'Por que espalhar os pontos de comunicação ajudava?',
        answer: `Em vez do ponto de comunicação com o exército ficar em somente um lugar, podendo ser destruído rapidamente, os americanos decidiram espalhar os pontos, para que, se alguém atacar um, ainda tenha um monte de ponto de comunicação.`,
      },
    ],
    {
      '1960': 0, guerra: 0, soviét: 0, soviet: 0, união: 0,
      descentraliz: 1, 'único ponto': 1,
      espalh: 2, exército: 2, exercito: 2,
    },
  ),

  // ───────────────────────── Baú 3 ─────────────────────────
  section(
    'Da guerra ao scroll infinito',
    [
      `A internet que você usa pra ver fotos da ex, ficar vendo vídeo de gatinho metendo o loko, acessando aqueles sites em guia anônima e ficar rolando uma tela de vídeo infinita, começou porque os caras estavam com medo de perder uma guerra e tiveram que pensar em um jeito de ficar um passo à frente do inimigo.\nBizarro, né? Nem tanto. Os computadores, GPS’s que conhecemos hoje também começaram em um contexto parecido com esse de guerra.`,
      `Na verdade, a maioria da tecnologia que usamos hoje começou durante alguma guerra, dizem que o ser humano evolui bastante quando não tá na zona de conforto, deve ser daí que vem essa ideia, não duvido nada, altamente verdadeira.`,
      `Tá, beleza. Já te expliquei o porquê e os motivos da internet passar a existir.\nMas você deve estar pensando: qual é a minha brisa então com essa teoria da internet morta?`,
      `Faz um tempo que parei de usar redes sociais. Simplesmente cansei, enjoei e caí fora. Mas eu tinha um motivo pra sair de vez. No começo, essa ideia estava na minha cabeça, mas ainda não fazia sentido por completo. O que eu sentia, na real, era uma repulsa e aquela sensação de "que porra eu tô fazendo no Instagram?". Só que depois de um tempo fora (e continuo fora até hoje), essa ideia foi se lapidando melhor na minha mente.\nUma palavra: orgânico.`,
    ],
    [
      {
        question: 'O que a internet de hoje tem a ver com a guerra?',
        answer: `Segundo o texto, a internet que você usa hoje, até pra rolar uma tela de vídeo infinita, começou porque os caras estavam com medo de perder uma guerra e tiveram que pensar em um jeito de ficar um passo à frente do inimigo.`,
      },
      {
        question: 'Só a internet nasceu em um contexto de guerra?',
        answer: `Não. O texto diz que os computadores e os GPS’s que conhecemos hoje também começaram em um contexto parecido, e que a maioria da tecnologia que usamos hoje começou durante alguma guerra.`,
      },
      {
        question: 'Por que o autor parou de usar redes sociais?',
        answer: `O autor conta que simplesmente cansou, enjoou e caiu fora. No começo, o que ele sentia era uma repulsa e a sensação de “que porra eu tô fazendo no Instagram?”. Depois de um tempo fora, a ideia da internet morta foi se lapidando melhor na mente dele, e ele resume tudo em uma palavra: orgânico.`,
      },
    ],
    {
      infinit: 0, scroll: 0,
      gps: 1, computador: 1, tecnologia: 1,
      instagram: 2, orgânic: 2, organic: 2, parei: 2, cansou: 2, 'redes sociais': 2,
    },
  ),

  // ───────────────────────── Baú 4 ─────────────────────────
  section(
    'Algoritmos e fazenda digital',
    [
      `Hoje, não é novidade pra ninguém que os algoritmos das redes te tratam como um mimadinho. Eles te mostram o que acham que você quer ver e te recomendam mais e mais do mesmo pra te manter rolando a tela infinita, te "entretendo".\nMas lá em 2021, essa ideia ainda não estava tão clara assim. E já tinha gente falando sobre essa teoria.`,
      `Quem aí ainda não ouviu falar da tal ‘fazenda digital’? É aquele esquema usado por pseudo influenciadores e subcelebridades para inflar artificialmente suas redes sociais. Eles contratam serviços que operam com dezenas ou até centenas de celulares ou contas falsas, os famosos bots, programados para curtir, comentar e interagir com suas postagens. Tudo isso para simular um engajamento que, na verdade, não existe. O objetivo é passar a imagem de que são mais populares ou relevantes do que realmente são.`,
      `Essa merda acontece á todo vapor na internet faz anos.\nA retórica é a seguinte: se a galera usa bots para se passar por humanos, simulando engajamento e relevância, e o algoritmo interpreta isso como sinal de importância e começa a te empurrar conteúdos desses “criadores”, então é sinal de que a internet que conhecíamos anos atrás já morreu, e morreu de morte matada.`,
    ],
    [
      {
        question: 'O que é a ‘fazenda digital’?',
        answer: `É o esquema usado por pseudo influenciadores e subcelebridades para inflar artificialmente suas redes sociais. Eles contratam serviços que operam com dezenas ou até centenas de celulares ou contas falsas, os famosos bots, programados para curtir, comentar e interagir com suas postagens, simulando um engajamento que, na verdade, não existe.`,
      },
      {
        question: 'O que os algoritmos fazem com você?',
        answer: `Segundo o texto, os algoritmos das redes te tratam como um mimadinho: mostram o que acham que você quer ver e recomendam mais e mais do mesmo pra te manter rolando a tela infinita, te “entretendo”.`,
      },
      {
        question: 'Por que a internet teria ‘morrido de morte matada’?',
        answer: `Pela retórica do texto: se a galera usa bots para se passar por humanos, simulando engajamento e relevância, e o algoritmo interpreta isso como sinal de importância e começa a te empurrar conteúdos desses “criadores”, então é sinal de que a internet que conhecíamos anos atrás já morreu, e morreu de morte matada.`,
      },
    ],
    {
      fazenda: 0, bot: 0, influenciador: 0, engajamento: 0,
      algoritmo: 1, mimad: 1,
      'morte matada': 2, morreu: 2, retórica: 2,
    },
  ),

  // ───────────────────────── Baú 5 ─────────────────────────
  section(
    'O fim dos fóruns',
    [
      `Não existem mais fóruns de discussão, nem interação genuína de um humano falando com outro humano na outra ponta. As poucas comunidades que ainda restam mal podem ser chamadas de comunidades de verdade. Na melhor das hipóteses, são grupos no Telegram e Whatsapp criados por alguém que só envia mensagens automatizadas. E a sua única possibilidade de interação é reagir com um "gostei"?\nkkkkkkkk que porra é essa?`,
      `Eu tenho até uma teoria do porquê a nossa geração tá fudida mentalmente. Uns cinco anos atrás, um moleque que não conseguia socializar na escola, no trabalho, em casa ou em outros lugares entrava na internet, ia pro fórum ou comunidade que participava e trocava ideia com os amigos sobre o jogo que gostava de jogar. Falavam sobre qual missão era mais difícil, quais servidores podiam jogar juntos e por aí vai.\nEm 2025, como uma pessoa faz isso?`,
      `Instagram é só influencer e treta de gênero. TikTok virou só dancinha estranha de pseudo dançarinos. Twitter... eu até dispenso comentários. YouTube? Anúncio pra caralho. Pra assistir um vídeo, primeiro tem que esperar uma intro com cinco anúncios no começo, depois mais quatro no meio do vídeo, e no final ainda tem alguém tentando te vender um curso e acesso a uma comunidade fechada pra falar sobre lançamento de sei lá o quê.\nO que é isso? Eu te digo. Internet morta. Acabou. É isso.`,
    ],
    [
      {
        question: 'O que aconteceu com os fóruns e as comunidades?',
        answer: `O texto afirma que não existem mais fóruns de discussão, nem interação genuína de um humano falando com outro humano na outra ponta. As poucas comunidades que ainda restam mal podem ser chamadas de comunidades de verdade: na melhor das hipóteses, são grupos no Telegram e Whatsapp criados por alguém que só envia mensagens automatizadas.`,
      },
      {
        question: 'Como era a internet para os jovens há uns cinco anos?',
        answer: `Um moleque que não conseguia socializar na escola, no trabalho, em casa ou em outros lugares entrava na internet, ia pro fórum ou comunidade que participava e trocava ideia com os amigos sobre o jogo que gostava de jogar, falando sobre qual missão era mais difícil e quais servidores podiam jogar juntos. O autor pergunta: em 2025, como uma pessoa faz isso?`,
      },
      {
        question: 'O que o autor diz sobre Instagram, TikTok, Twitter e YouTube?',
        answer: `Instagram é só influencer e treta de gênero. TikTok virou só dancinha estranha de pseudo dançarinos. Sobre o Twitter, ele diz que até dispensa comentários. No YouTube, tem que esperar uma intro com cinco anúncios no começo, mais quatro no meio do vídeo e, no final, ainda tem alguém tentando te vender um curso e acesso a uma comunidade fechada.`,
      },
    ],
    {
      fórum: 0, forum: 0, comunidade: 0, telegram: 0, whatsapp: 0,
      geração: 1, geracao: 1, moleque: 1, '2025': 1,
      instagram: 2, tiktok: 2, twitter: 2, youtube: 2, anúncio: 2, anuncio: 2,
    },
  ),

  // ───────────────────────── Baú 6 ─────────────────────────
  section(
    'A culpa não é da IA',
    [
      `Como vocês têm coragem de dizer que a inteligência artificial é o problema? A ideia de criar máquinas capazes de aprender não surgiu ontem. O conceito de machine learning existe desde pelo menos os anos 1950. Em 1999, isso já estava tão presente que o próprio filme Matrix tratava dessas questões. Ou seja, essa discussão é antiga, e culpar a tecnologia agora é ignorar décadas de desenvolvimento e reflexão.`,
      `A internet não surgiu num mar de flores, isso é fato. Mas o jeito como as pessoas usam e os incentivos lucrativos das empresas estão transformando a internet numa terra arrasada. Um ambiente cada vez mais improdutivo, artificial, sufocado por interesses.`,
      `E, como sempre, vocês miram no alvo errado. Atacam o sintoma, ignoram a causa. Reclamam na superfície.\nE aí? esse texto foi feito por IA?!`,
    ],
    [
      {
        question: 'A inteligência artificial é o problema?',
        answer: `Para o autor, não. Ele lembra que a ideia de criar máquinas capazes de aprender não surgiu ontem: o conceito de machine learning existe desde pelo menos os anos 1950 e, em 1999, o filme Matrix já tratava dessas questões. Culpar a tecnologia agora é ignorar décadas de desenvolvimento e reflexão.`,
      },
      {
        question: 'Qual seria a causa do problema, segundo o texto?',
        answer: `O jeito como as pessoas usam e os incentivos lucrativos das empresas estão transformando a internet numa terra arrasada, um ambiente cada vez mais improdutivo, artificial, sufocado por interesses. O autor diz que as pessoas atacam o sintoma, ignoram a causa e reclamam na superfície.`,
      },
    ],
    {
      'inteligência artificial': 0, 'inteligencia artificial': 0, 'machine learning': 0, matrix: 0,
      '1999': 0, '1950': 0, máquinas: 0,
      'terra arrasada': 1, causa: 1, sintoma: 1, lucr: 1, empresas: 1,
    },
  ),

  // ───────────────────────── Baú 7 ─────────────────────────
  section(
    'A única solução: Nostr',
    [
      `# A ÚNICA SOLUÇÃO!\nNão adianta tentar mudar a árvore de lugar, você tem que mudar de árvore.\nVocê conhece o protocolo nostr? 2\nNostr é um protocolo de código aberto, uma rede descentralizada.`,
      `A prova de otários, e ainda por cima um dos desenvolvedores dessa rede é um brasileiro, conhecido como Fiatjaf.\nNostr significa: Notes and Other Stuff Transmitted by Relays.\nTraduzindo pro português direto: Notas e outras coisas transmitidas por servidores.\nPorque essa rede é muito foda?`,
      `# Clientes\nO protocolo nostr não funciona como outras redes de comunicação. Não fica preso em somente um servidor centralizado que se cair ou sair do ar já era. Tipo insta, twitter, Facebook e outros.\nVocê pode usar qualquer app que tenha o protocolo Nostr. Ou seja, tem vários apps pra escolher, aí você pega o que mais curtir.\nÉ só baixar, usar de boa e, se não gostar, troca por outro quando quiser, sem perder seu perfil, suas comunidades nem seus posts, independente do app que escolher.`,
    ],
    [
      {
        question: 'O que é o Nostr?',
        answer: `Nostr é um protocolo de código aberto, uma rede descentralizada. O texto diz que um dos desenvolvedores dessa rede é um brasileiro, conhecido como Fiatjaf.`,
      },
      {
        question: 'O que significa Nostr?',
        answer: `Nostr significa: Notes and Other Stuff Transmitted by Relays. Traduzindo pro português direto: Notas e outras coisas transmitidas por servidores.`,
      },
      {
        question: 'Por que o Nostr não depende de um único servidor?',
        answer: `Porque o protocolo nostr não funciona como outras redes de comunicação: não fica preso em somente um servidor centralizado que, se cair ou sair do ar, já era, como acontece com insta, twitter, Facebook e outros. Você pode usar qualquer app que tenha o protocolo Nostr e trocar por outro quando quiser, sem perder seu perfil, suas comunidades nem seus posts.`,
      },
    ],
    {
      nostr: 0, fiatjaf: 0, 'código aberto': 0, 'codigo aberto': 0, brasileiro: 0, descentraliz: 0,
      significa: 1, 'notes and other': 1, relay: 1,
      servidor: 2, centraliz: 2, cliente: 2,
    },
  ),

  // ───────────────────────── Baú 8 ─────────────────────────
  section(
    'Sem algoritmos, com chaves',
    [
      `# Á prova de algoritmos inúteis.\nO Nostr é à prova de algoritmos inúteis não fica te empurrando conteúdo que você nem pediu.\nNo Nostr, não tem essa. Você vê o que as pessoas que você realmente segue e quer acompanhar postam, na ordem que elas publicam, sem nenhum algoritmo decidindo por você. O bagulho é você no controle total do que aparece pra você, nada de sugestões malucas ou propaganda toda hora.\nIsso deixa a experiência mais limpa, mais real e orgânica, como a internet deveria ser até hoje.`,
      `# Como começa a usar essa parada?\nPra começar no Nostr não é igual criar uma conta normal com e-mail e senha.\nLá você tem duas chaves, uma pública (npub) que todo mundo vê e outra privada que só você tem. (nsec)\nA chave pública é seu “@” e a privada é tipo sua senha, que permite você postar e controlar seu perfil.\nQuando você baixa um app que usa Nostr, ele cria essas chaves pra você ou deixa importar uma que já tenha. Daí é só seguir pessoas, postar e participar.`,
      `Importante guardar bem a chave privada, porque se perder não tem essa de “recuperar minha conta” nada disso, já foi, perdeu pra sempre.\nUse um gerenciador de senhas confiável. Por exemplo, Bitwarden. (Já falei sobre ele aqui no perfil)\nA sua chave privada (nsec) também serve pra você fazer backup de um cliente pra outro.\nPor exemplo, você não gosta mais de um app e quer acessar seu perfil em outro app cliente do nostr.\nVocê usa sua chave privada pra ter acesso a conta, tipo fazer o login, você faz login usando sua chave privada. É a sua senha pra acessar a rede e seu perfil.`,
    ],
    [
      {
        question: 'Como o Nostr lida com algoritmos?',
        answer: `O texto diz que no Nostr você vê o que as pessoas que você realmente segue e quer acompanhar postam, na ordem que elas publicam, sem nenhum algoritmo decidindo por você, e sem sugestões malucas ou propaganda toda hora.`,
      },
      {
        question: 'Como funcionam as chaves npub e nsec?',
        answer: `Em vez de e-mail e senha, você tem duas chaves: uma pública (npub) que todo mundo vê e outra privada (nsec) que só você tem. A chave pública é seu “@” e a privada é tipo sua senha, que permite você postar e controlar seu perfil.`,
      },
      {
        question: 'E se eu perder a chave privada?',
        answer: `Não tem essa de “recuperar minha conta”: já foi, perdeu pra sempre. Por isso o texto recomenda guardar bem a chave privada em um gerenciador de senhas confiável, por exemplo o Bitwarden.`,
      },
      {
        question: 'Como troco de app sem perder meu perfil?',
        answer: `Você usa sua chave privada (nsec) para fazer login em outro app cliente do nostr: ela também serve pra você fazer backup de um cliente pra outro.`,
      },
    ],
    {
      algoritmo: 0, propaganda: 0,
      npub: 1, nsec: 1, 'chave pública': 1, 'chave publica': 1,
      bitwarden: 2, perder: 2, 'gerenciador': 2,
      backup: 3, login: 3, trocar: 3,
    },
  ),

  // ───────────────────────── Baú 9 ─────────────────────────
  section(
    'Clientes Nostr',
    [
      `Agora vamos falar sobre os apps clientes do nostr.\n# Clientes Nostr que eu recomendo\nPrimal: Cliente open source para Android, focado em simplicidade e velocidade. Está disponível no F-Droid, GitHub e Play Store.`,
      `Amethyst: App open source para Android com foco em privacidade e recursos avançados. Pode ser baixado pelo GitHub, F-Droid e Play Store.\nDamus: Cliente Nostr open source para iOS, muito popular e estável, com interface simples e fácil de usar, ideal para quem quer começar no Nostr sem complicação.`,
      `# Pra navegadores!\nSnort.social: Cliente Nostr open source para navegador focado em simplicidade e velocidade. Tem uma interface limpa e fácil de usar, ideal para quem quer algo leve e funcional sem muita complicação.\nExistem outros clientes pra navegadores mas a minha recomendação é o Snort.social por gosto pessoal e pela segurança, eu achei mais seguro e confiável.`,
    ],
    [
      {
        question: 'Quais clientes Nostr o autor recomenda para celular?',
        answer: `Para Android: Primal (open source, focado em simplicidade e velocidade; disponível no F-Droid, GitHub e Play Store) e Amethyst (open source, com foco em privacidade e recursos avançados; pode ser baixado pelo GitHub, F-Droid e Play Store). Para iOS: Damus, open source, muito popular e estável, com interface simples e fácil de usar.`,
      },
      {
        question: 'E para navegadores?',
        answer: `A recomendação é o Snort.social, cliente Nostr open source para navegador, com interface limpa e fácil de usar. O autor o recomenda por gosto pessoal e pela segurança: achou mais seguro e confiável. O texto diz que existem outros clientes pra navegadores.`,
      },
    ],
    {
      primal: 0, amethyst: 0, damus: 0, android: 0, iphone: 0, celular: 0,
      snort: 1, navegador: 1, browser: 1,
    },
  ),

  // ───────────────────────── Baú 10 ─────────────────────────
  section(
    'A moral da história',
    [
      `# A moral da história é a seguinte\nAs redes não vão parar de se inflar de algoritmos te empurrando coisa que você não quer.\nIsso vai ter fazer mal e você vai querer culpar as redes, a culpa não são delas. São só instrumentos daqueles que usam elas.`,
      `A teoria da internet morta precisava de um fork, e eu o trouxe, e no futuro vários outros também irão trazer suas soluções baseadas em seu tempo.\nSe você quer se conectar com pessoas, discutir ideias e não virar refém do algoritmo mas sim conhecer a internet orgânica e viva, o único jeito hoje é usando a rede Nostr.\nFora isso você vai ficar dando murro em ponta de faca e desperdiçando seu tempo.\nNão seja besta.\nEsse texto fica por aqui. ✅\nCriptograficamente!`,
      `1\nhttps://forum.agoraroad.com/index.php?threads/dead-internet-theory-most-of-the-internet-is-fake.3011/\n2\nhttps://nostr.com/`,
      `# Comentários\nCaralho, que texto foda. Acha que os fóruns podem voltar um dia pro "mainstream"?`,
      `Esse seu texto é maravilhoso. Agradeço demais por explicar esses conceitos e estou verdadeiramente feliz por conhecer a rede descentralizada NOSTR que é a internet que eu sonhava que existiria apenas depois de 2030. Não sei a quanto tempo existe o NOSTR, mas eu estou muito feliz em conhecer as vantagens que ele tem. Uma rede realmente descentralizada onde os conteúdos não se perdem e estou fora do alcance de algoritmos e propagandas é uma realidade virtual maravilhosa.\nAinda estarei com os meus arquivos (textos, imagens, áudios, vídeos e até jogos) postados e atualizados em alguma rede NOTR. Ler esse texto valeu cada frase e parágrafo. Sinceramente eu andava bem triste com os rumos da internet e pensava que uma possível alternativa decente só viria depois de 2030.`,
    ],
    [
      {
        question: 'Qual é a moral da história?',
        answer: `As redes não vão parar de se inflar de algoritmos te empurrando coisa que você não quer. A culpa não é delas: são só instrumentos daqueles que usam elas.`,
      },
      {
        question: 'Qual é a solução que o autor propõe?',
        answer: `Se você quer se conectar com pessoas, discutir ideias e não virar refém do algoritmo, mas sim conhecer a internet orgânica e viva, o único jeito hoje, segundo o texto, é usando a rede Nostr.`,
      },
      {
        question: 'O que o autor quer dizer com “fork”?',
        answer: `O texto diz que a teoria da internet morta precisava de um fork, e que o autor o trouxe; no futuro, vários outros também irão trazer suas soluções baseadas em seu tempo.`,
      },
    ],
    {
      moral: 0, culpa: 0, instrumento: 0,
      solução: 1, solucao: 1, nostr: 1, 'ponta de faca': 1,
      fork: 2,
    },
  ),
];
