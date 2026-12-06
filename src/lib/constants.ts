import type { AppStatus, OppModality, OppStatus, OppType } from './types'

export const AREAS = [
  'Tecnologia da Informação',
  'Administração',
  'Saúde e Enfermagem',
  'Logística',
  'Indústria e Mecânica',
  'Eletrotécnica e Eletrônica',
  'Edificações e Construção',
  'Química e Meio Ambiente',
  'Marketing e Comunicação',
  'Design e Multimídia',
  'Finanças e Contabilidade',
  'Turismo e Hospitalidade',
  'Agropecuária',
  'Segurança do Trabalho',
  'Outras áreas',
]

export const TYPE_LABEL: Record<OppType, string> = {
  estagio: 'Estágio',
  aprendiz: 'Jovem Aprendiz',
  primeiro_emprego: 'Primeiro emprego',
}
export const MODALITY_LABEL: Record<OppModality, string> = {
  presencial: 'Presencial',
  remoto: 'Remoto',
  hibrido: 'Híbrido',
}
export const OPP_STATUS_LABEL: Record<OppStatus, string> = {
  rascunho: 'Rascunho',
  publicada: 'Publicada',
  encerrada: 'Encerrada',
}
export const APP_STATUS_LABEL: Record<AppStatus, string> = {
  enviada: 'Interesse enviado',
  encaminhada: 'Encaminhado à empresa',
  em_analise: 'Em análise',
  aprovada: 'Aprovado',
  nao_selecionada: 'Não selecionado',
  cancelada: 'Cancelado',
}
export const APP_STATUS_HINT: Record<AppStatus, string> = {
  enviada: 'Recebemos seu interesse. A equipe vai revisar e encaminhar seu perfil.',
  encaminhada: 'Seu perfil foi enviado para a empresa.',
  em_analise: 'A empresa está analisando os candidatos.',
  aprovada: 'Parabéns! A empresa ou a equipe vai entrar em contato.',
  nao_selecionada: 'Desta vez não deu. Continue se candidatando, sua vaga está chegando.',
  cancelada: 'Você retirou o interesse nesta vaga.',
}

export const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']

export const SKILL_SUGGESTIONS = [
  'Pacote Office', 'Excel', 'Comunicação', 'Trabalho em equipe', 'Atendimento ao cliente', 'Organização',
  'HTML', 'CSS', 'JavaScript', 'Python', 'Banco de dados', 'Redes', 'Manutenção de computadores',
  'Canva', 'Redes sociais', 'Photoshop', 'AutoCAD', 'Leitura de projetos', 'Eletricidade básica',
  'Primeiros socorros', 'Controle de estoque', 'Inglês básico', 'Rotinas administrativas', 'Contabilidade básica',
]
