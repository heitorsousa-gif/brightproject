import type { Metadata } from "next";
import { Diretorio, type Contato } from "@/components/colaboradores";
import { Cabecalho } from "@/components/ui";
import { listarPessoas } from "@/lib/data/repositorio";
import { usuarioAtual } from "@/lib/sessao";

export const metadata: Metadata = { title: "Colaboradores" };

export default async function Colaboradores() {
  const u = await usuarioAtual();
  const pessoas = await listarPessoas();
  // Só os campos de contato vão para o navegador (nada de perfil ou permissões).
  const contatos: Contato[] = pessoas.map((p) => ({
    nome: p.nome,
    email: p.email,
    setor: p.setor,
    cargo: p.cargo,
    ramal: p.ramal,
    telefone: p.telefone,
    grupos: p.grupos,
  }));

  return (
    <>
      <Cabecalho
        titulo="Colaboradores"
        subtitulo={`${contatos.length} pessoas, organizadas por setor. Os dados vêm da aba Pessoas da planilha.`}
      />
      <Diretorio contatos={contatos} meuEmail={u.email} />
      <p className="mt-6 text-xs text-muted">
        Telefones aparecem só para quem autorizou. Para corrigir seus dados, fale com a secretaria.
      </p>
    </>
  );
}
