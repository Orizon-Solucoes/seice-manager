# SEICE Manager

Sistema web para gestão do patrimônio tecnológico e das manutenções de TI em ambientes escolares.

O **SEICE Manager** centraliza o inventário de equipamentos, a identificação patrimonial, o acompanhamento de reparos e a consulta de informações operacionais das unidades escolares.

## Funcionalidades

- Cadastro e consulta de equipamentos por tipo, patrimônio, unidade e situação.
- Gestão de Chromebooks, notebooks, impressoras, projetores e Access Points.
- Identificação de equipamentos por QR Code.
- Histórico de manutenções, envios para reparo e retornos.
- Consulta de dados técnicos, como número de série e endereço MAC, conforme as permissões.
- Indicadores e relatórios para acompanhamento do inventário e das manutenções.
- Controle de acesso e separação de dados por unidade.
- Interface responsiva com temas claro e escuro.

## Tecnologias

- **Next.js**, **React** e **TypeScript**
- **Tailwind CSS**
- **TiDB Cloud** (compatível com MySQL)
- **mysql2**
- **pnpm**

## Executar localmente

### Pré-requisitos

- Node.js 24 ou versão compatível com o projeto
- pnpm
- Acesso a uma instância MySQL/TiDB autorizada

### Instalação

```bash
git clone https://github.com/Orizon-Solucoes/seice-manager.git
cd seice-manager
pnpm install
```

Crie o arquivo `.env.local` na raiz do projeto:

```dotenv
DB_HOST=SEU_HOST
DB_PORT=4000
DB_USER=SEU_USUARIO
DB_PASSWORD=SUA_SENHA
DB_NAME=chromebook_manager
```

Preencha as variáveis com as credenciais do ambiente autorizado. Não versione arquivos de ambiente nem compartilhe credenciais.

### Desenvolvimento

```bash
pnpm dev
```

Acesse [http://localhost:3000](http://localhost:3000).

### Outros comandos

```bash
pnpm lint
pnpm build
pnpm start
```

## Ambiente

A aplicação utiliza banco MySQL/TiDB e deve ser configurada com acesso restrito ao banco correspondente. Informações reais do inventário e dados operacionais não fazem parte deste repositório.

O acesso à aplicação exige autenticação. As permissões são verificadas no servidor; a seleção de unidade no navegador não substitui essa validação.

## Links

- **Aplicação:** https://seicemanager.vercel.app/
- **Repositório:** https://github.com/Orizon-Solucoes/seice-manager

---

Desenvolvido e mantido pela **Orizon Soluções**.
