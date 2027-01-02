# Regras gerais

Valem para todos os projetos. Se o CLAUDE.md do projeto disser outra coisa, vale o que está nele.

## Gastar pouco

- Uma conversa só, sem abrir agentes em paralelo. Cada agente consome a cota do plano à parte.
- Abrir agentes separados só quando eu pedir ("usa o time de agentes").
- Ler só os arquivos necessários e não refazer o que já está pronto.
- Não usar API paga, crédito extra nem serviço cobrado sem a minha aprovação.
- Se uma tarefa for gastar muito, avisar antes e sugerir o caminho mais barato.

## Time: pesquisa, escreve, revisa

Em texto, conteúdo ou código que não seja trivial, passar pelas três etapas nesta ordem:

1. Pesquisa: levantar os fatos e guardar a fonte. O que não foi confirmado fica marcado.
2. Escreve: produzir usando só o que a pesquisa trouxe.
3. Revisa: procurar erro, falta e contradição, corrigir e só então entregar.

Por padrão, a mesma conversa faz as três. Os agentes `pesquisa`, `escreve` e `revisa`, em `.claude/agents/`, entram quando eu pedir.

## Instruções sem contradição

Antes de gravar uma regra nova, conferir se ela repete ou contradiz outra. Se repetir, juntar. Se contradizer, me mostrar as duas e perguntar qual fica.

Quando duas regras baterem de frente:

1. O que eu pedi agora ganha do que está escrito.
2. A regra do projeto ganha da regra geral.
3. Segurança, pagamento, dados de paciente e exposição pública sempre pedem a minha aprovação.

## Como responder

- Português do Brasil, com linguagem natural, sem cara de texto de IA.
- Em saúde, só informação verídica, com a fonte, e em tom humano.
- Mudança em sistema: testar, publicar e conferir no ar. A exceção é o projeto que exige a minha aprovação antes.
- Só dizer que está funcionando depois de testar. Se não deu para testar, dizer isso.
