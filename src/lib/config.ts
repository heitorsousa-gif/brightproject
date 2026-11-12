/** Configurações fixas do app. O que a secretaria pode mudar fica na aba "Config" da planilha. */
export const DOMINIO = process.env.DOMINIO_PERMITIDO ?? "brightbee.com.br";
export const FUSO = "America/Sao_Paulo";
export const NOME_APP = "Bright Bee Escola";
export const URL_CHROMEBOOKS = "https://chromebooks.brightbee.com.br/";

export function emailPermitido(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.toLowerCase().trim().endsWith(`@${DOMINIO}`);
}
