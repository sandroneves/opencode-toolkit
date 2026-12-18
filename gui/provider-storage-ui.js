"use strict";

const PANEL = Object.freeze({
  analytics: "provider-analytics",
  storage: "storage-management",
});
const SETTINGS_PAGE = "provider-storage-settings";

const PROVIDER_RPC = "provider-usage.usage";
const STORAGE_RPC = "storage.inventory";
const PREFERENCE_STORE = "provider-usage.excluded-providers.v1";
const CLEANUP_DIALOG = "storage-cleanup-review";
const BACKUP_DIALOG = "storage-backup-setup";
const DAY = 24 * 60 * 60 * 1000;

const STORAGE_CATEGORIES = new Set([
  "database",
  "database-wal",
  "database-shm",
  "tool-output",
  "tools",
  "shell",
  "log",
  "snapshot",
  "storage",
  "repos",
  "cache-bin",
  "browser-exports",
  "models-manifest",
]);
const CLEANUP_CATEGORIES = ["staging", "generations", "orphan-keys", "tool-output", "logs"];
const BACKUP_SELECTION_KEYS = [
  "config",
  "secrets",
  "data",
  "toolkitState",
  "pluginManifest",
  "toolOutput",
  "logs",
  "pluginCache",
];
const PATH_FREE_STORAGE_METHODS = new Set([
  "cleanupPreview",
  "cleanupExecute",
  "backupDestination",
  "backupEstimate",
  "backupStart",
]);
const DEFAULT_BACKUP_SELECTION = Object.freeze({
  config: true,
  secrets: false,
  data: true,
  toolkitState: true,
  pluginManifest: true,
  toolOutput: false,
  logs: false,
  pluginCache: false,
});
const ANALYTICS_RANGES = ["today", "24h", "7d", "30d", "90d", "all"];
const FALLBACK_MODES = ["stop", "ask", "preset"];
const PLAN_RANK = {
  plus: 0,
  pro: 1,
  team: 2,
  business: 3,
  enterprise: 4,
  free: 6,
};

// Proposed catalog copy for strings that do not exist in gui/locales yet.
// The registration module falls back to English, or Brazilian Portuguese for
// Portuguese interfaces, until the orchestrator adds these keys to the locale
// catalogs. Existing native catalog keys always take precedence.
const COPY = Object.freeze({
  "provider.analytics.title": ["Detailed usage", "Uso detalhado"],
  "provider.analytics.description": [
    "Usage estimates from local OpenCode session history.",
    "Estimativas de uso com base no histórico local de sessões do OpenCode.",
  ],
  "provider.analytics.range": ["Period", "Período"],
  "provider.analytics.range.today": ["Today", "Hoje"],
  "provider.analytics.range.24h": ["24 hours", "24 horas"],
  "provider.analytics.range.7d": ["7 days", "7 dias"],
  "provider.analytics.range.30d": ["30 days", "30 dias"],
  "provider.analytics.range.90d": ["90 days", "90 dias"],
  "provider.analytics.range.all": ["All time", "Todo o período"],
  "provider.analytics.provider": ["Provider", "Provedor"],
  "provider.analytics.session": ["Session and subagents", "Sessão e subagentes"],
  "provider.analytics.allProviders": ["All providers", "Todos os provedores"],
  "provider.analytics.allSessions": ["All sessions", "Todas as sessões"],
  "provider.analytics.cost": ["Estimated cost", "Custo estimado"],
  "provider.analytics.tokens": ["Tokens processed", "Tokens processados"],
  "provider.analytics.sessions": ["Sessions", "Sessões"],
  "provider.analytics.requests": ["Requests", "Requisições"],
  "provider.analytics.activity": ["Daily activity", "Atividade diária"],
  "provider.analytics.activityUnavailable": [
    "Daily activity is not separated by provider.",
    "A atividade diária não é separada por provedor.",
  ],
  "provider.analytics.noActivity": ["No activity in this period.", "Nenhuma atividade neste período."],
  "provider.analytics.models": ["By provider and model", "Por provedor e modelo"],
  "provider.analytics.noModels": ["No model usage in this period.", "Sem uso de modelos neste período."],
  "provider.analytics.noUsage": ["No usage data is available.", "Não há dados de uso disponíveis."],
  "provider.analytics.unpriced": ["{{formattedCount}} unpriced tokens", "{{formattedCount}} tokens sem preço"],
  "provider.analytics.steps": ["{{steps}} steps", "{{steps}} etapas"],
  "provider.analytics.costNote": [
    "Costs are estimates recorded by OpenCode; they may not reflect credits or negotiated prices.",
    "Os custos são estimativas registradas pelo OpenCode e podem não refletir créditos ou preços negociados.",
  ],
  "provider.analytics.loading": ["Loading usage history…", "Carregando histórico de uso…"],
  "provider.analytics.refreshing": ["Updating usage history…", "Atualizando histórico de uso…"],
  "provider.analytics.stale": [
    "Could not refresh. Showing the last valid data.",
    "Não foi possível atualizar. Exibindo os últimos dados válidos.",
  ],
  "provider.analytics.failed": ["Could not load usage history.", "Não foi possível carregar o histórico de uso."],
  "provider.analytics.retry": ["Try again", "Tentar novamente"],
  "provider.preferences.title": ["Composer summary", "Resumo do compositor"],
  "provider.preferences.description": [
    "Choose which providers appear in the composer quota summary.",
    "Escolha quais provedores aparecem no resumo de cotas do compositor.",
  ],
  "provider.preferences.show": ["Show {{provider}} in the composer summary", "Mostrar {{provider}} no resumo do compositor"],
  "provider.failover.title": ["When quota runs out", "Quando a cota acaba"],
  "provider.failover.description": [
    "Set what should happen when a provider's quota is confirmed as exhausted.",
    "Defina o que deve acontecer quando a cota de um provedor estiver comprovadamente esgotada.",
  ],
  "provider.failover.switchAccount": ["Switch to another account for {{provider}}", "Trocar para outra conta de {{provider}}"],
  "provider.failover.switchDescription": [
    "For scheduled prompts, uses a fresh, known quota when possible. Switching the active account may affect other sessions using this provider.",
    "Para prompts agendados, usa uma cota atual e conhecida quando possível. Trocar a conta ativa pode afetar outras sessões deste provedor.",
  ],
  "provider.failover.switchUnavailable": [
    "Scheduled account switching is available only for OpenAI and OpenRouter in this host.",
    "A troca de conta em prompts agendados só está disponível para OpenAI e OpenRouter neste host.",
  ],
  "provider.failover.confirmSwitch": [
    "Allow the active provider account to change for future requests? Other sessions using this provider may be affected. Work in progress is not resent.",
    "Permitir a troca da conta ativa do provedor para pedidos futuros? Outras sessões que usam este provedor podem ser afetadas. O trabalho em andamento não será reenviado.",
  ],
  "provider.failover.mode": ["When {{provider}} reaches its limit", "Quando {{provider}} atingir o limite"],
  "provider.failover.stop": ["Stop", "Parar"],
  "provider.failover.ask": ["Ask which model to use", "Perguntar qual modelo usar"],
  "provider.failover.preset": ["Use a preset model", "Usar um modelo predefinido"],
  "provider.failover.destination": ["Destination model for {{provider}}", "Modelo de destino para {{provider}}"],
  "provider.failover.chooseModel": ["Choose a model…", "Escolha um modelo…"],
  "provider.failover.noModels": ["No models are available in the current catalog.", "Não há modelos disponíveis no catálogo atual."],
  "provider.failover.modelUnavailable": [
    "The saved model is not in the current catalog.",
    "O modelo salvo não está no catálogo atual.",
  ],
  "provider.failover.presetDescription": [
    "Saving a preset allows the active session's model to switch automatically when quota is exhausted. Work already in progress is not resent.",
    "Salvar um modelo permite trocar automaticamente o modelo da sessão ativa quando a cota acabar. O trabalho em andamento não será reenviado.",
  ],
  "provider.failover.confirmPreset": [
    "Allow the active session's model to switch to {{model}} automatically when {{provider}}'s quota is exhausted? The change applies to future prompts; work already in progress is not resent.",
    "Permitir que o modelo da sessão ativa mude automaticamente para {{model}} quando a cota de {{provider}} acabar? A alteração vale para os próximos prompts; o trabalho em andamento não será reenviado.",
  ],
  "provider.failover.usePreset": ["Use preset model", "Usar modelo predefinido"],
  "provider.failover.pause": ["Pause scheduled prompts for {{provider}}", "Pausar prompts agendados de {{provider}}"],
  "provider.failover.pauseDescription": [
    "Pause an overdue task only when the server can attribute the exhausted quota to this provider.",
    "Pausa uma tarefa vencida apenas quando o servidor consegue atribuir a cota esgotada a este provedor.",
  ],
  "provider.failover.pauseUnavailable": [
    "This host cannot reliably attribute scheduled prompt failures to this provider.",
    "Este host não consegue atribuir com segurança as falhas de prompts agendados a este provedor.",
  ],
  "provider.failover.recoveryUnavailable": [
    "This host cannot apply a fallback model to the current session.",
    "Este host não consegue aplicar um modelo alternativo à sessão atual.",
  ],
  "provider.failover.confirmPause": [
    "Allow scheduled prompts to pause when the server confirms this provider's quota is exhausted?",
    "Permitir que prompts agendados sejam pausados quando o servidor confirmar que a cota deste provedor acabou?",
  ],
  "provider.failover.cancel": ["Cancel", "Cancelar"],
  "provider.failover.sameProviderUnavailable": [
    "This host cannot bind an isolated account switch. The setting applies only when the provider supports it.",
    "Este host não consegue vincular uma troca isolada de conta. A opção só funciona quando o provedor oferece esse suporte.",
  ],
  "provider.failover.saved": ["Failover settings saved.", "Configuração de recuperação salva."],
  "provider.failover.failed": ["Could not save failover settings.", "Não foi possível salvar a configuração de recuperação."],
  "provider.failover.denied": ["The host denied this change.", "O host não permitiu esta alteração."],
  "provider.failover.noProviders": ["No connected providers are available.", "Não há provedores conectados disponíveis."],
  "provider.storageSettings.title": ["Provider and storage settings", "Configurações de provedores e armazenamento"],
  "provider.storageSettings.description": [
    "Manage provider quota preferences, failover and local storage policies.",
    "Gerencie as preferências de cotas, a recuperação de falhas e as políticas de armazenamento local.",
  ],
  "storage.management.title": ["Storage management", "Gerenciar armazenamento"],
  "storage.management.description": [
    "Review local storage totals, retention rules and scheduled cleanup history.",
    "Consulte os totais locais, as regras de retenção e o histórico de limpeza agendada.",
  ],
  "storage.management.occupied": ["Storage in use", "Armazenamento ocupado"],
  "storage.management.total": ["Total tracked", "Total monitorado"],
  "storage.management.loading": ["Loading storage summary…", "Carregando resumo do armazenamento…"],
  "storage.management.empty": ["No storage scan is available yet.", "Ainda não há uma leitura do armazenamento."],
  "storage.management.incomplete": ["Some storage sizes could not be read.", "Não foi possível ler alguns tamanhos de armazenamento."],
  "storage.management.refreshStale": ["Could not refresh the storage summary. Showing the last valid data.", "Não foi possível atualizar o resumo do armazenamento. Exibindo os últimos dados válidos."],
  "storage.management.showBreakdown": ["Show storage breakdown", "Mostrar detalhamento do armazenamento"],
  "storage.management.hideBreakdown": ["Hide storage breakdown", "Ocultar detalhamento do armazenamento"],
  "storage.management.policies": ["Retention and schedule", "Retenção e agendamento"],
  "storage.management.openSettings": ["Open storage settings", "Abrir configurações de armazenamento"],
  "storage.management.actions": ["Cleanup and backup", "Limpeza e backup"],
  "storage.management.cleanup": ["Review cleanup", "Revisar limpeza"],
  "storage.management.backup": ["Create a backup", "Criar backup"],
  "storage.cleanup.title": ["Review cleanup", "Revisar limpeza"],
  "storage.cleanup.loading": ["Preparing a fresh cleanup review…", "Preparando uma nova revisão de limpeza…"],
  "storage.cleanup.stale": [
    "This review could not be refreshed. The items below are outdated and cannot be deleted.",
    "Não foi possível atualizar esta revisão. Os itens abaixo estão desatualizados e não podem ser excluídos.",
  ],
  "storage.cleanup.failed": ["Could not prepare the cleanup review.", "Não foi possível preparar a revisão de limpeza."],
  "storage.cleanup.executeFailed": ["Cleanup could not be completed. Review a fresh list before trying again.", "Não foi possível concluir a limpeza. Revise uma nova lista antes de tentar novamente."],
  "storage.cleanup.empty": ["Nothing is currently eligible for cleanup.", "Nada está elegível para limpeza no momento."],
  "storage.cleanup.total": ["Eligible for review", "Elegível para revisão"],
  "storage.cleanup.selectAll": ["Select all", "Selecionar tudo"],
  "storage.cleanup.selectNone": ["Clear selection", "Limpar seleção"],
  "storage.cleanup.selected": ["{{count}} selected · {{size}}", "{{count}} selecionados · {{size}}"],
  "storage.cleanup.selectItem": ["Select {{category}} cleanup item", "Selecionar item de limpeza: {{category}}"],
  "storage.cleanup.ageDays": ["About {{days}} days old", "Com cerca de {{days}} dias"],
  "storage.cleanup.reason.orphan-empty": ["Empty, unreferenced plugin cache", "Cache vazio de plugin não referenciado"],
  "storage.cleanup.reason.orphan-key": ["Unreferenced plugin cache", "Cache de plugin não referenciado"],
  "storage.cleanup.reason.staging-aged": ["Abandoned staging data", "Dados de preparação abandonados"],
  "storage.cleanup.reason.rejected-marker": ["Rejected install marker", "Marcador de instalação rejeitada"],
  "storage.cleanup.reason.generation-surplus": ["Older than the retained plugin generations", "Mais antigo que as gerações de plugin mantidas"],
  "storage.cleanup.reason.tool-output-aged": ["Past the configured retention period", "Fora do período de retenção configurado"],
  "storage.cleanup.reason.log-aged": ["Past the configured retention period", "Fora do período de retenção configurado"],
  "storage.cleanup.reason.log-over-cap": ["Exceeds the configured log size limit", "Excede o limite de tamanho configurado para logs"],
  "storage.cleanup.reason.unknown": ["Eligible item", "Item elegível"],
  "storage.cleanup.retry": ["Refresh review", "Atualizar revisão"],
  "storage.cleanup.deleteSelected": ["Delete selected items", "Excluir itens selecionados"],
  "storage.cleanup.confirmTitle": ["Confirm cleanup", "Confirmar limpeza"],
  "storage.cleanup.confirmBody": ["Delete the selected items ({{count}} · {{size}})? This cannot be undone.", "Excluir os itens selecionados ({{count}} · {{size}})? Esta ação não pode ser desfeita."],
  "storage.cleanup.confirmAction": ["Delete items", "Excluir itens"],
  "storage.cleanup.executing": ["Deleting the selected items…", "Excluindo os itens selecionados…"],
  "storage.cleanup.complete": ["Cleanup finished · {{deleted}} removed · {{skipped}} skipped · {{failed}} failed · {{size}} freed", "Limpeza concluída · {{deleted}} removidos · {{skipped}} ignorados · {{failed}} com falha · {{size}} liberados"],
  "storage.cleanup.done": ["Done", "Concluído"],
  "storage.cleanup.close": ["Close", "Fechar"],
  "storage.backup.title": ["Create a backup", "Criar backup"],
  "storage.backup.description": [
    "Choose a folder inside the active workspace. Only the folder's workspace-relative location is sent for validation.",
    "Escolha uma pasta dentro do workspace ativo. Apenas o local relativo ao workspace é enviado para validação.",
  ],
  "storage.backup.workspaceRequired": [
    "Open this panel from a workspace to choose a backup folder.",
    "Abra este painel em um workspace para escolher a pasta do backup.",
  ],
  "storage.backup.pickerUnavailable": ["The host folder picker is unavailable. No backup can be started.", "O seletor de pastas do host está indisponível. Não é possível iniciar o backup."],
  "storage.backup.chooseFolder": ["Choose backup folder", "Escolher pasta do backup"],
  "storage.backup.chooseFolderTitle": ["Choose a backup folder inside this workspace", "Escolha uma pasta de backup dentro deste workspace"],
  "storage.backup.folderSelected": ["Backup folder selected inside this workspace.", "Pasta do backup selecionada dentro deste workspace."],
  "storage.backup.folderOutsideWorkspace": [
    "Choose a folder inside the active workspace. The selected folder was not used.",
    "Escolha uma pasta dentro do workspace ativo. A pasta selecionada não foi usada.",
  ],
  "storage.backup.folderFailed": ["Could not validate the selected folder. No folder path was sent.", "Não foi possível validar a pasta escolhida. Nenhum caminho foi enviado."],
  "storage.backup.selection": ["What to include", "O que incluir"],
  "storage.backup.config": ["OpenCode configuration", "Configuração do OpenCode"],
  "storage.backup.secrets": ["Authentication secrets", "Segredos de autenticação"],
  "storage.backup.data": ["Sessions database", "Banco de dados das sessões"],
  "storage.backup.toolkitState": ["Toolkit settings", "Configurações do Toolkit"],
  "storage.backup.pluginManifest": ["Installed plugin list", "Lista de plugins instalados"],
  "storage.backup.toolOutput": ["Tool output", "Saída de ferramentas"],
  "storage.backup.logs": ["Logs", "Logs"],
  "storage.backup.pluginCache": ["Plugin cache", "Cache de plugins"],
  "storage.backup.secretsAck": ["I understand this backup may include authentication secrets.", "Entendo que este backup pode incluir segredos de autenticação."],
  "storage.backup.noSelection": ["Choose at least one category.", "Escolha pelo menos uma categoria."],
  "storage.backup.estimate": ["Estimate backup", "Estimar backup"],
  "storage.backup.estimating": ["Estimating backup contents…", "Estimando o conteúdo do backup…"],
  "storage.backup.estimateSummary": ["{{count}} files · {{size}} estimated", "{{count}} arquivos · {{size}} estimados"],
  "storage.backup.estimateFailed": ["Could not estimate this backup.", "Não foi possível estimar este backup."],
  "storage.backup.estimateStale": ["This estimate is out of date. Re-estimate before starting.", "Esta estimativa está desatualizada. Faça uma nova estimativa antes de iniciar."],
  "storage.backup.error.destination-not-a-directory": ["The selected destination is not a folder.", "O destino selecionado não é uma pasta."],
  "storage.backup.error.destination-not-found": ["The selected destination is no longer available.", "O destino selecionado não está mais disponível."],
  "storage.backup.error.destination-unreadable": ["The selected destination cannot be accessed.", "Não foi possível acessar o destino selecionado."],
  "storage.backup.error.destination-inside-source": ["Choose a destination outside the data being backed up.", "Escolha um destino fora dos dados incluídos no backup."],
  "storage.backup.error.destination-inside-workspace": ["Choose a destination outside the workspace.", "Escolha um destino fora do workspace."],
  "storage.backup.error.destination-not-absolute": ["The server could not resolve the selected destination.", "O servidor não conseguiu resolver o destino selecionado."],
  "storage.backup.error.unknown": ["The destination or selection could not be validated.", "Não foi possível validar o destino ou a seleção."],
  "storage.backup.warning.secrets-selected-but-auth-json-missing": ["No authentication file was found to include.", "Nenhum arquivo de autenticação foi encontrado para incluir."],
  "storage.backup.warning.database-not-found": ["The sessions database was not found.", "O banco de dados das sessões não foi encontrado."],
  "storage.backup.warning.database-copied-live-triple": ["A live database copy may not be fully consistent. Stop OpenCode for a guaranteed-consistent backup.", "Uma cópia do banco em uso pode não ser totalmente consistente. Feche o OpenCode para garantir a consistência."],
  "storage.backup.warning.unknown": ["The server reported a backup caution.", "O servidor informou um alerta sobre o backup."],
  "storage.backup.start": ["Start backup", "Iniciar backup"],
  "storage.backup.starting": ["Starting backup…", "Iniciando backup…"],
  "storage.backup.confirmTitle": ["Confirm backup", "Confirmar backup"],
  "storage.backup.confirmBody": ["Start a backup of the selected categories? The estimate is {{size}} across {{count}} files. The chosen folder is {{path}} inside this workspace.", "Iniciar um backup das categorias selecionadas? A estimativa é de {{size}} em {{count}} arquivos. A pasta escolhida é {{path}}, dentro deste workspace."],
  "storage.backup.confirmAction": ["Start backup", "Iniciar backup"],
  "storage.backup.folderPath": ["Selected folder: {{path}}", "Pasta selecionada: {{path}}"],
  "storage.backup.started": ["Backup started in {{path}}.", "Backup iniciado em {{path}}."],
  "storage.backup.startFailed": ["The backup could not be started. Review the folder and estimate again.", "Não foi possível iniciar o backup. Confira a pasta e faça uma nova estimativa."],
  "storage.backup.close": ["Close", "Fechar"],
  "storage.cleanup.staging": ["Abandoned staging installs", "Instalações abandonadas em preparação"],
  "storage.cleanup.generations": ["Surplus plugin generations", "Gerações excedentes de plugins"],
  "storage.cleanup.orphan-keys": ["Unreferenced plugin caches", "Caches de plugins não referenciados"],
  "storage.cleanup.tool-output": ["Aged tool output", "Saída de ferramentas antiga"],
  "storage.cleanup.logs": ["Old or oversized logs", "Logs antigos ou grandes demais"],
  "storage.retention.title": ["Retention", "Retenção"],
  "storage.retention.show": ["Show retention settings", "Mostrar configurações de retenção"],
  "storage.retention.hide": ["Hide retention settings", "Ocultar configurações de retenção"],
  "storage.retention.keepGenerations": ["Plugin generations to keep", "Gerações de plugins a manter"],
  "storage.retention.toolOutputDays": ["Tool output retention (days)", "Retenção da saída de ferramentas (dias)"],
  "storage.retention.logDays": ["Log retention (days)", "Retenção de logs (dias)"],
  "storage.retention.logCap": ["Maximum log size (MB)", "Tamanho máximo dos logs (MB)"],
  "storage.retention.saving": ["Saving storage settings…", "Salvando configurações de armazenamento…"],
  "storage.retention.saved": ["Storage settings saved.", "Configurações de armazenamento salvas."],
  "storage.retention.stale": ["Could not save. Showing the last saved settings.", "Não foi possível salvar. Exibindo as últimas configurações salvas."],
  "storage.retention.failed": ["Could not load storage settings.", "Não foi possível carregar as configurações de armazenamento."],
  "storage.schedule.title": ["Scheduled cleanup", "Limpeza agendada"],
  "storage.schedule.show": ["Show schedule settings", "Mostrar configurações do agendamento"],
  "storage.schedule.hide": ["Hide schedule settings", "Ocultar configurações do agendamento"],
  "storage.schedule.enabled": ["Run scheduled cleanup", "Executar limpeza agendada"],
  "storage.schedule.mode": ["Mode", "Modo"],
  "storage.schedule.report": ["Report only (delete nothing)", "Somente relatório (não excluir nada)"],
  "storage.schedule.auto": ["Delete automatically", "Excluir automaticamente"],
  "storage.schedule.categoryIncluded": ["Included in automatic cleanup", "Incluído na limpeza automática"],
  "storage.schedule.categoryExcluded": ["Not scheduled", "Não agendado"],
  "storage.schedule.autoUnavailable": [
    "Automatic cleanup cannot be enabled here until each eligible item can be reviewed safely.",
    "A limpeza automática não pode ser ativada aqui até que cada item elegível possa ser revisado com segurança.",
  ],
  "storage.schedule.autoConfigured": [
    "Automatic deletion is configured. This view will not enable it or change its categories; switch to report-only or turn the schedule off.",
    "A exclusão automática está configurada. Esta tela não a ativará nem alterará as categorias; mude para somente relatório ou desative o agendamento.",
  ],
  "storage.schedule.nextRun": ["Next run: {{time}}", "Próxima execução: {{time}}"],
  "storage.schedule.due": ["Due at the next check", "Prevista para a próxima verificação"],
  "storage.schedule.disabled": ["Scheduled cleanup is off.", "A limpeza agendada está desativada."],
  "storage.schedule.history": ["Run history", "Histórico de execuções"],
  "storage.schedule.history.show": ["Show run history", "Mostrar histórico de execuções"],
  "storage.schedule.history.hide": ["Hide run history", "Ocultar histórico de execuções"],
  "storage.schedule.historyEmpty": ["No scheduled runs yet.", "Ainda não houve execuções agendadas."],
  "storage.schedule.historyLoading": ["Loading run history…", "Carregando histórico de execuções…"],
  "storage.schedule.historyFailed": ["Could not load run history.", "Não foi possível carregar o histórico de execuções."],
  "storage.schedule.saved": ["Schedule saved.", "Agendamento salvo."],
  "storage.schedule.auditSummary": [
    "{{items}} items planned · {{size}} · {{deferred}} deferred · {{outcome}}",
    "{{items}} itens previstos · {{size}} · {{deferred}} adiados · {{outcome}}",
  ],
  "storage.schedule.outcome.report-only": ["Report only", "Somente relatório"],
  "storage.schedule.outcome.completed": ["Completed", "Concluído"],
  "storage.schedule.outcome.unknown": ["Unknown result", "Resultado desconhecido"],
  "storage.schedule.stale": ["Could not save the schedule. Showing the last saved settings.", "Não foi possível salvar o agendamento. Exibindo as últimas configurações salvas."],
  "storage.schedule.failed": ["Could not load the schedule.", "Não foi possível carregar o agendamento."],
  "storage.common.retry": ["Refresh", "Atualizar"],
});

const COPY_PROPOSALS = Object.freeze(
  Object.entries(COPY).map(([key, [en, ptBR]]) => Object.freeze({ key, en, ptBR })),
);

const CLEANUP_REASON_KEYS = Object.freeze({
  "orphan-empty": "storage.cleanup.reason.orphan-empty",
  "orphan-key": "storage.cleanup.reason.orphan-key",
  "staging-aged": "storage.cleanup.reason.staging-aged",
  "rejected-marker": "storage.cleanup.reason.rejected-marker",
  "generation-surplus": "storage.cleanup.reason.generation-surplus",
  "tool-output-aged": "storage.cleanup.reason.tool-output-aged",
  "log-aged": "storage.cleanup.reason.log-aged",
  "log-over-cap": "storage.cleanup.reason.log-over-cap",
});
const BACKUP_ERROR_KEYS = Object.freeze({
  "destination-not-a-directory": "storage.backup.error.destination-not-a-directory",
  "destination-not-found": "storage.backup.error.destination-not-found",
  "destination-unreadable": "storage.backup.error.destination-unreadable",
  "destination-inside-source": "storage.backup.error.destination-inside-source",
  "destination-inside-workspace": "storage.backup.error.destination-inside-workspace",
  "destination-not-absolute": "storage.backup.error.destination-not-absolute",
});
const BACKUP_WARNING_KEYS = Object.freeze({
  "secrets-selected-but-auth-json-missing": "storage.backup.warning.secrets-selected-but-auth-json-missing",
  "database-not-found": "storage.backup.warning.database-not-found",
});

function looksLikeAbsolutePath(value) {
  return typeof value === "string"
    && (/^(?:[a-z]:|[\\/]{1,2})/i.test(value));
}

function isSafeOpaqueID(value) {
  return typeof value === "string"
    && value.length > 0
    && value.length <= 512
    && value.trim() === value
    && !looksLikeAbsolutePath(value);
}

function isSafeWorkspaceRelativePath(value) {
  if (typeof value !== "string" || !value.trim() || looksLikeAbsolutePath(value)) return false;
  return !value.split(/[\\/]/).some((part) => part === "..");
}

function containsAbsolutePath(value) {
  if (looksLikeAbsolutePath(value)) return true;
  if (Array.isArray(value)) return value.some(containsAbsolutePath);
  if (value && typeof value === "object") return Object.values(value).some(containsAbsolutePath);
  return false;
}

function normalizeCleanupPreview(input) {
  if (
    !input
    || !isSafeOpaqueID(input.previewId)
    || !Number.isFinite(input.generatedAt)
    || !Number.isFinite(input.totalBytes)
    || input.totalBytes < 0
    || !Array.isArray(input.items)
  ) throw { message: "invalid cleanup preview" };

  const items = input.items.map((item) => {
    if (
      !item
      || !isSafeOpaqueID(item.id)
      || !CLEANUP_CATEGORIES.includes(item.category)
      || typeof item.reason !== "string"
      || !Number.isFinite(item.bytes)
      || item.bytes < 0
      || !Number.isFinite(item.ageMs)
    ) throw { message: "invalid cleanup item" };
    return {
      id: item.id,
      category: item.category,
      reasonKey: CLEANUP_REASON_KEYS[item.reason] || "storage.cleanup.reason.unknown",
      bytes: item.bytes,
      ageMs: item.ageMs,
    };
  });
  if (new Set(items.map((item) => item.id)).size !== items.length) {
    throw { message: "duplicate cleanup item" };
  }
  return {
    previewId: input.previewId,
    generatedAt: input.generatedAt,
    totalBytes: input.totalBytes,
    items,
  };
}

function safeBackupWarningKey(value) {
  if (typeof value !== "string") return "storage.backup.warning.unknown";
  if (value.startsWith("database-copied-live-triple")) {
    return "storage.backup.warning.database-copied-live-triple";
  }
  return BACKUP_WARNING_KEYS[value] || "storage.backup.warning.unknown";
}

function normalizeBackupEstimate(input) {
  if (
    !input
    || !Number.isFinite(input.estimatedBytes)
    || input.estimatedBytes < 0
    || !Number.isFinite(input.fileCount)
    || input.fileCount < 0
    || !Array.isArray(input.errors)
    || !Array.isArray(input.warnings)
  ) throw { message: "invalid backup estimate" };
  return {
    estimatedBytes: input.estimatedBytes,
    fileCount: input.fileCount,
    errors: input.errors.map((error) => BACKUP_ERROR_KEYS[error] || "storage.backup.error.unknown"),
    warnings: input.warnings.map(safeBackupWarningKey),
  };
}

function normalizeCleanupResult(input) {
  if (
    !input
    || !Array.isArray(input.outcomes)
    || !Number.isFinite(input.totalFreedBytes)
    || input.totalFreedBytes < 0
  ) throw { message: "invalid cleanup result" };
  const statuses = new Set(["deleted", "skipped-locked", "failed", "missing"]);
  const outcomes = input.outcomes.map((outcome) => {
    if (
      !outcome
      || !isSafeOpaqueID(outcome.id)
      || !CLEANUP_CATEGORIES.includes(outcome.category)
      || !statuses.has(outcome.status)
      || !Number.isFinite(outcome.bytesFreed)
      || outcome.bytesFreed < 0
    ) throw { message: "invalid cleanup outcome" };
    return {
      status: outcome.status,
      bytesFreed: outcome.bytesFreed,
    };
  });
  return {
    totalFreedBytes: input.totalFreedBytes,
    deleted: outcomes.filter((item) => item.status === "deleted").length,
    skipped: outcomes.filter((item) => item.status === "skipped-locked" || item.status === "missing").length,
    failed: outcomes.filter((item) => item.status === "failed").length,
  };
}

function registerProviderStorageUi(ctx) {
  const ui = ctx.ui || require("@opencode/ui");
  const service = (name) => {
    try {
      return ctx.GetService(name);
    } catch {
      return undefined;
    }
  };

  const server = service("Server");
  const i18n = service("I18n");
  const store = service("Store");
  const modelsService = service("Models");
  const dialog = service("Dialog");
  const layout = service("Layout");
  const workspace = service("Workspace");
  const signal = typeof ctx.CreateSignal === "function"
    ? ctx.CreateSignal()
    : { version: 0, Fire() { this.version += 1; }, Version() { return this.version; } };

  const localeTag = () => {
    try {
      return i18n?.Locale?.()?.tag || i18n?.Locale?.()?.id || "en";
    } catch {
      return "en";
    }
  };
  const translate = (key, args) => {
    const canCheckCatalog = typeof i18n?.Has === "function";
    let exists = canCheckCatalog && i18n.Has(key);
    if (!exists && args && args.count !== undefined && typeof i18n?.Has === "function") {
      exists = i18n.Has(`${key}.one`) || i18n.Has(`${key}.other`);
    }
    if (exists && typeof i18n?.T === "function") return i18n.T(key, args);
    if (!canCheckCatalog && typeof i18n?.T === "function") {
      const translated = i18n.T(key, args);
      if (translated !== key) return translated;
    }
    const proposal = COPY[key];
    if (!proposal) return typeof i18n?.T === "function" ? i18n.T(key, args) : key;
    let message = proposal[0];
    for (const [name, value] of Object.entries(args || {})) {
      message = message.replaceAll(`{{${name}}}`, String(value));
    }
    return message;
  };
  const number = (value, format) => {
    try {
      return i18n?.Number ? i18n.Number(value, format) : new Intl.NumberFormat(localeTag(), format).format(value);
    } catch {
      return String(value);
    }
  };
  const date = (value) => {
    try {
      return i18n?.Date ? i18n.Date(value, "dateTime") : new Date(value).toLocaleString(localeTag());
    } catch {
      return new Date(value).toLocaleString();
    }
  };
  const handler = (view, fn) => typeof view.Handler === "function" ? view.Handler(fn) : fn;
  const changed = () => signal.Fire();
  const memo = (view, key, build) =>
    view.Memo(key, typeof signal.Version === "function" ? signal.Version() : signal.version, build);

  const state = {
    providers: { loading: false, accounts: undefined, error: undefined },
    analytics: {
      loading: false,
      range: "7d",
      providerID: "all",
      sessionID: "",
      requestID: 0,
      stats: undefined,
      error: undefined,
    },
    failover: {
      loading: false,
      policies: [],
      capabilities: undefined,
      error: undefined,
      loaded: false,
      errorsByProvider: Object.create(null),
      successByProvider: Object.create(null),
      busyProviders: new Set(),
      pendingPreset: new Set(),
      models: [],
    },
    storage: {
      snapshotLoading: false,
      snapshot: undefined,
      snapshotError: undefined,
      expandedInventory: false,
      settingsLoading: false,
      settings: undefined,
      settingsError: undefined,
      settingsBusy: false,
      settingsSaved: false,
      expandedRetention: false,
      scheduleLoading: false,
      scheduleRefreshPending: false,
      schedule: undefined,
      scheduleError: undefined,
      scheduleBusy: false,
      scheduleSaved: false,
      expandedSchedule: false,
      historyLoading: false,
      history: undefined,
      historyError: undefined,
      expandedHistory: false,
      cleanup: {
        previewLoading: false,
        preview: undefined,
        previewFresh: false,
        previewError: undefined,
        selectedItemIDs: new Set(),
        confirming: false,
        executeBusy: false,
        executeError: undefined,
        result: undefined,
      },
      backup: {
        folderBusy: false,
        estimateBusy: false,
        estimateStale: false,
        estimate: undefined,
        estimateSelectionKey: undefined,
        destinationID: undefined,
        folderSelected: false,
        folderRelativePath: undefined,
        selection: { ...DEFAULT_BACKUP_SELECTION },
        secretsAcknowledged: false,
        confirming: false,
        startBusy: false,
        started: false,
        error: undefined,
      },
    },
  };
  let stopped = false;

  const errorKey = (error) => {
    const response = error?.response;
    const message = String(error?.message || response?.error || response?.json?.error || "");
    if (
      response?.status === 403
      || /server[- ]write|capabilit|permission|forbidden|not authorized|denied/i.test(message)
    ) return "state.capabilityDenied";
    if (!server || typeof server.RpcAsync !== "function") return "state.serverUnavailable";
    return "state.serverFailed";
  };

  const rpc = async (rpcID, method, input) => {
    if (!server || typeof server.RpcAsync !== "function") {
      throw { message: "local server unavailable" };
    }
    if (rpcID === STORAGE_RPC && PATH_FREE_STORAGE_METHODS.has(method) && containsAbsolutePath(input)) {
      throw { message: "path-free storage request rejected" };
    }
    let response;
    try {
      response = await server.RpcAsync(rpcID, method, input, { server: "local" });
    } catch (error) {
      throw { message: error instanceof Error ? error.message : String(error) };
    }
    if (!response?.ok) throw { response, message: response?.error };
    if (!response.json || typeof response.json !== "object" || Array.isArray(response.json)) {
      throw { response, message: "invalid server response" };
    }
    return response.json;
  };

  const providerStore = (() => {
    try {
      return store?.Value?.(PREFERENCE_STORE, { excludedProviderIDs: [] });
    } catch {
      return undefined;
    }
  })();
  let fallbackPreferences = { excludedProviderIDs: [] };
  const preferences = () => {
    let raw;
    try {
      raw = providerStore?.Get?.();
    } catch {
      raw = undefined;
    }
    const excluded = Array.isArray(raw?.excludedProviderIDs)
      ? raw.excludedProviderIDs.filter((id) => typeof id === "string").map((id) => id.trim().toLowerCase()).filter(Boolean)
      : fallbackPreferences.excludedProviderIDs;
    return { excludedProviderIDs: [...new Set(excluded)] };
  };
  const providerSelected = (providerID) =>
    !preferences().excludedProviderIDs.includes(String(providerID || "").trim().toLowerCase());
  const setProviderSelected = (providerID, selected) => {
    const id = String(providerID || "").trim().toLowerCase();
    if (!id) return;
    const excluded = new Set(preferences().excludedProviderIDs);
    if (selected) excluded.delete(id);
    else excluded.add(id);
    fallbackPreferences = { excludedProviderIDs: [...excluded] };
    try {
      providerStore?.Set?.(fallbackPreferences);
    } catch {
      // Keep the in-memory setting for this window if host persistence fails.
    }
    changed();
  };
  try {
    providerStore?.Changed?.Connect?.(() => changed());
  } catch {
    // Store change notifications are optional in synthetic or older hosts.
  }

  const providerOptions = () => {
    const map = new Map();
    for (const account of state.providers.accounts || []) {
      const id = typeof account?.providerID === "string" ? account.providerID.trim().toLowerCase() : "";
      if (!id || map.has(id)) continue;
      map.set(id, {
        id,
        name: typeof account.providerName === "string" && account.providerName.trim()
          ? account.providerName.trim()
          : account.providerID.trim(),
      });
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  };

  const normalizeProviderID = (value) =>
    typeof value === "string" ? value.trim().toLowerCase() : "";
  const knownRemaining = (account) => {
    const windows = [
      ...(Array.isArray(account?.windows) ? account.windows : []),
      ...(account?.primary ? [account.primary] : []),
      ...(account?.secondary ? [account.secondary] : []),
    ];
    const values = windows.map((window) =>
      Number.isFinite(window?.remainingPercent)
        ? window.remainingPercent
        : Number.isFinite(window?.usedPercent)
          ? 100 - window.usedPercent
          : undefined,
    ).filter(Number.isFinite);
    return values.length ? Math.min(...values) : undefined;
  };
  const planRank = (account) => PLAN_RANK[String(account?.planType || "").trim().toLowerCase()] ?? 5;
  const bestFirstAccountOrder = (providerID) => (state.providers.accounts || [])
    .filter((account) => normalizeProviderID(account?.providerID) === providerID)
    .map((account, index) => {
      const remaining = knownRemaining(account);
      const exhausted = account?.limitReached === true || remaining === 0;
      return {
        account,
        index,
        quotaRank: exhausted ? 2 : remaining > 0 ? 0 : 1,
        planRank: planRank(account),
        remaining: remaining ?? 0,
      };
    })
    .sort((a, b) =>
      a.quotaRank - b.quotaRank
      || a.planRank - b.planRank
      || b.remaining - a.remaining
      || String(a.account?.label || "").localeCompare(String(b.account?.label || ""))
      || String(a.account?.id || "").localeCompare(String(b.account?.id || ""))
      || a.index - b.index,
    )
    .map((entry) => entry.account.id);

  const normalizeModels = () => {
    let entries = [];
    try {
      entries = modelsService?.List?.() || [];
    } catch {
      entries = [];
    }
    const seen = new Set();
    state.failover.models = entries.flatMap((entry) => {
      const providerID = String(entry?.providerId || "").trim();
      const modelID = String(entry?.modelId || "").trim();
      if (!providerID || !modelID) return [];
      const key = `${providerID}\0${modelID}`;
      if (seen.has(key)) return [];
      seen.add(key);
      return [{
        providerID,
        modelID,
        label: `${entry.providerName || providerID} · ${entry.name || modelID}`,
      }];
    }).sort((a, b) => a.providerID.localeCompare(b.providerID) || a.label.localeCompare(b.label));
    changed();
  };
  try {
    modelsService?.Changed?.Connect?.(() => normalizeModels());
  } catch {
    // The model catalog may not be exposed in every host.
  }
  normalizeModels();

  const defaultPolicy = (providerID) => ({
    version: 1,
    providerID,
    accountSwitchEnabled: false,
    accountOrder: [],
    pauseScheduledPrompts: false,
    fallbackMode: "stop",
  });
  const policyFor = (providerID) =>
    state.failover.policies.find((policy) => normalizeProviderID(policy?.providerID) === providerID)
    || defaultPolicy(providerID);
  const normalizePolicyForWrite = (policy) => ({
    version: 1,
    providerID: normalizeProviderID(policy.providerID),
    accountSwitchEnabled: policy.accountSwitchEnabled === true,
    accountOrder: Array.isArray(policy.accountOrder) ? policy.accountOrder.filter((id) => typeof id === "string") : [],
    pauseScheduledPrompts: policy.pauseScheduledPrompts === true,
    fallbackMode: FALLBACK_MODES.includes(policy.fallbackMode) ? policy.fallbackMode : "stop",
    ...(policy.fallbackMode === "preset" && policy.destination
      ? { destination: {
        providerID: String(policy.destination.providerID || "").trim(),
        modelID: String(policy.destination.modelID || "").trim(),
        ...(policy.destination.variant ? { variant: String(policy.destination.variant) } : {}),
      } }
      : {}),
  });
  const encodeModel = (model) => {
    const part = (value) => encodeURIComponent(value).replaceAll("'", "%27");
    return `${part(model.providerID)}|${part(model.modelID)}`;
  };
  const decodeModel = (value) => {
    try {
      const parts = String(value).split("|");
      if (parts.length !== 2) return undefined;
      const providerID = decodeURIComponent(parts[0]).trim();
      const modelID = decodeURIComponent(parts[1]).trim();
      return providerID && modelID ? { providerID, modelID } : undefined;
    } catch {
      return undefined;
    }
  };

  async function loadProviders(fresh = false) {
    if (stopped || state.providers.loading) return;
    state.providers.loading = true;
    state.providers.error = undefined;
    changed();
    try {
      const result = await rpc(PROVIDER_RPC, "read", { fresh: fresh === true });
      if (result.ok !== true || !Array.isArray(result.accounts)) {
        throw { message: result.error || "provider usage unavailable" };
      }
      if (!stopped) state.providers.accounts = result.accounts;
    } catch (error) {
      if (!stopped) state.providers.error = errorKey(error);
    } finally {
      if (!stopped) {
        state.providers.loading = false;
        changed();
      }
    }
  }

  async function loadFailover() {
    if (stopped || state.failover.loading) return;
    state.failover.loading = true;
    state.failover.error = undefined;
    changed();
    try {
      const result = await rpc(PROVIDER_RPC, "failoverRead", {});
      if (result.ok !== true || !Array.isArray(result.policies)) {
        throw { message: result.error || "failover settings unavailable" };
      }
      if (!stopped) {
        state.failover.policies = result.policies;
        state.failover.capabilities = result.capabilities || {};
        state.failover.loaded = true;
      }
    } catch (error) {
      if (!stopped) state.failover.error = errorKey(error);
    } finally {
      if (!stopped) {
        state.failover.loading = false;
        changed();
      }
    }
  }

  async function saveFailover(policy) {
    const next = normalizePolicyForWrite(policy);
    const providerID = next.providerID;
    if (!providerID || stopped || state.failover.busyProviders.has(providerID)) return false;
    state.failover.busyProviders.add(providerID);
    delete state.failover.errorsByProvider[providerID];
    delete state.failover.successByProvider[providerID];
    changed();
    try {
      const result = await rpc(PROVIDER_RPC, "failoverWrite", { policy: next });
      if (result.ok !== true || !Array.isArray(result.policies)) {
        throw { message: result.error || "failover settings save failed" };
      }
      if (stopped) return false;
      state.failover.policies = result.policies;
      state.failover.capabilities = result.capabilities || state.failover.capabilities;
      state.failover.successByProvider[providerID] = true;
      return true;
    } catch (error) {
      if (!stopped) {
        const reason = errorKey(error);
        state.failover.errorsByProvider[providerID] =
          reason === "state.capabilityDenied" || reason === "state.serverUnavailable"
            ? reason
            : "provider.failover.failed";
      }
      return false;
    } finally {
      if (!stopped) {
        state.failover.busyProviders.delete(providerID);
        changed();
      }
    }
  }

  async function confirmAction(title, description, confirmText, danger = false) {
    if (!dialog || typeof dialog.ConfirmAsync !== "function") return false;
    try {
      return (await dialog.ConfirmAsync({
        title,
        body: description,
        confirmLabel: confirmText,
        cancelLabel: translate("provider.failover.cancel"),
        destructive: danger,
      })) === true;
    } catch {
      return false;
    }
  }

  async function setAccountSwitch(providerID, enabled) {
    if (enabled && !["openai", "openrouter"].includes(providerID)) return;
    const policy = policyFor(providerID);
    if (enabled) {
      const confirmed = await confirmAction(
        translate("provider.failover.switchAccount", { provider: providerOptions().find((item) => item.id === providerID)?.name || providerID }),
        translate("provider.failover.confirmSwitch"),
        translate("provider.failover.switchAccount", { provider: providerID }),
        false,
      );
      if (!confirmed || stopped) return;
    }
    await saveFailover({
      ...policy,
      providerID,
      accountSwitchEnabled: enabled,
      accountOrder: enabled ? bestFirstAccountOrder(providerID) : policy.accountOrder,
    });
  }

  async function setPauseScheduled(providerID, enabled) {
    if (enabled && state.failover.capabilities?.scheduledPauseAttribution === false) return;
    const policy = policyFor(providerID);
    if (enabled) {
      const provider = providerOptions().find((item) => item.id === providerID)?.name || providerID;
      const confirmed = await confirmAction(
        translate("provider.failover.pause", { provider }),
        translate("provider.failover.confirmPause"),
        translate("provider.failover.pause", { provider }),
        false,
      );
      if (!confirmed || stopped) return;
    }
    await saveFailover({ ...policy, providerID, pauseScheduledPrompts: enabled });
  }

  async function setFallbackMode(providerID, mode) {
    if (!FALLBACK_MODES.includes(mode)) return;
    if (mode !== "stop" && state.failover.capabilities?.manualSessionModelRecovery === false) return;
    const policy = policyFor(providerID);
    if (mode === "preset") {
      state.failover.pendingPreset.add(providerID);
      changed();
      return;
    }
    state.failover.pendingPreset.delete(providerID);
    changed();
    await saveFailover({ ...policy, providerID, fallbackMode: mode });
  }

  async function setFailoverDestination(providerID, value) {
    const destination = decodeModel(value);
    if (!destination) return;
    if (
      state.failover.capabilities?.automaticCrossProvider === false
      && normalizeProviderID(destination.providerID) !== normalizeProviderID(providerID)
    ) return;
    const model = state.failover.models.find((entry) =>
      entry.providerID === destination.providerID && entry.modelID === destination.modelID,
    );
    if (!model) return;
    const policy = policyFor(providerID);
    const confirmed = await confirmAction(
      translate("provider.failover.title"),
      translate("provider.failover.confirmPreset", {
        provider: providerOptions().find((item) => item.id === providerID)?.name || providerID,
        model: model.label,
      }),
      translate("provider.failover.usePreset"),
      false,
    );
    if (!confirmed || stopped) {
      state.failover.pendingPreset.delete(providerID);
      changed();
      return;
    }
    state.failover.pendingPreset.delete(providerID);
    changed();
    await saveFailover({ ...policy, providerID, fallbackMode: "preset", destination });
  }

  async function loadAnalytics(range = state.analytics.range, sessionID = state.analytics.sessionID) {
    if (stopped) return;
    const nextRange = ANALYTICS_RANGES.includes(range) ? range : "7d";
    const nextSession = typeof sessionID === "string" ? sessionID : "";
    const requestID = ++state.analytics.requestID;
    state.analytics.range = nextRange;
    state.analytics.sessionID = nextSession;
    state.analytics.loading = true;
    state.analytics.error = undefined;
    changed();
    try {
      const result = await rpc(PROVIDER_RPC, "analytics", {
        range: nextRange,
        ...(nextSession ? { sessionID: nextSession } : {}),
      });
      if (!Array.isArray(result.models) || !result.tokens || typeof result.tokens !== "object") {
        throw { message: "invalid analytics response" };
      }
      if (!stopped && requestID === state.analytics.requestID) state.analytics.stats = result;
    } catch (error) {
      if (!stopped && requestID === state.analytics.requestID) state.analytics.error = errorKey(error);
    } finally {
      if (!stopped && requestID === state.analytics.requestID) {
        state.analytics.loading = false;
        changed();
      }
    }
  }

  function analyticsModels() {
    const models = state.analytics.stats?.models || [];
    return state.analytics.providerID === "all"
      ? models
      : models.filter((model) => model?.model?.providerID === state.analytics.providerID);
  }
  function analyticsMetricTotals() {
    const models = analyticsModels();
    const tokens = models.reduce((sum, model) => {
      const value = model?.tokens || {};
      return sum
        + (Number(value.input) || 0)
        + (Number(value.output) || 0)
        + (Number(value.reasoning) || 0)
        + (Number(value.cache?.read) || 0)
        + (Number(value.cache?.write) || 0);
    }, 0);
    const requests = models.reduce((sum, model) => sum + (Number(model?.steps) || 0), 0);
    const cost = models.reduce((sum, model) => sum + (Number(model?.cost) || 0), 0);
    const sessions = state.analytics.providerID === "all"
      ? Number(state.analytics.stats?.sessions) || 0
      : Number.isFinite(state.analytics.stats?.providerSessions?.[state.analytics.providerID])
        ? state.analytics.stats.providerSessions[state.analytics.providerID]
        : undefined;
    return { tokens, requests, cost, sessions };
  }

  const DEFAULT_STORAGE_SETTINGS = {
    version: 1,
    keepGenerations: 2,
    toolOutputDays: 30,
    logDays: 30,
    logCapMB: 100,
  };
  const normalizeStorageSettings = (input) => {
    const raw = input && typeof input === "object" ? input : {};
    const clamp = (key, min, max) => {
      const value = raw[key];
      return typeof value === "number" && Number.isFinite(value)
        ? Math.min(max, Math.max(min, Math.floor(value)))
        : DEFAULT_STORAGE_SETTINGS[key];
    };
    return {
      version: 1,
      keepGenerations: clamp("keepGenerations", 1, 5),
      toolOutputDays: clamp("toolOutputDays", 1, 3650),
      logDays: clamp("logDays", 1, 3650),
      logCapMB: clamp("logCapMB", 1, 10000),
    };
  };
  const normalizeSchedule = (input) => {
    const raw = input && typeof input === "object" ? input : {};
    const boolRecord = (value) => Object.fromEntries(
      CLEANUP_CATEGORIES.map((category) => [category, value?.[category] === true]),
    );
    return {
      version: 1,
      enabled: raw.enabled === true,
      mode: raw.mode === "auto" ? "auto" : "report",
      categories: boolRecord(raw.categories),
      previewSeen: boolRecord(raw.previewSeen),
      lastRunAt: typeof raw.lastRunAt === "number" && Number.isFinite(raw.lastRunAt) ? raw.lastRunAt : null,
    };
  };

  function storageBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "—";
    const units = ["B", "KB", "MB", "GB", "TB"];
    let value = bytes;
    let unit = 0;
    while (value >= 1000 && unit < units.length - 1) {
      value /= 1000;
      unit += 1;
    }
    return `${number(value, { maxFraction: unit === 0 || value >= 10 ? 0 : 1 })} ${units[unit]}`;
  }
  function scheduleAuditSummary(run) {
    const items = Number.isFinite(run?.plannedItems) ? run.plannedItems : 0;
    const size = storageBytes(Number.isFinite(run?.plannedBytes) ? run.plannedBytes : 0);
    const deferred = Number.isFinite(run?.deferredCount) ? run.deferredCount : 0;
    const outcomeKey = `storage.schedule.outcome.${run?.outcome}`;
    const outcome = COPY[outcomeKey]
      ? translate(outcomeKey)
      : translate("storage.schedule.outcome.unknown");
    return translate("storage.schedule.auditSummary", {
      items: number(items),
      size,
      deferred: number(deferred),
      outcome,
    });
  }

  async function loadStorageSnapshot(fresh = false) {
    const storage = state.storage;
    if (stopped || storage.snapshotLoading) return;
    storage.snapshotLoading = true;
    storage.snapshotError = undefined;
    changed();
    try {
      const result = await rpc(STORAGE_RPC, "scan", { fresh: fresh === true });
      if (!Array.isArray(result.categories)) throw { message: "invalid storage response" };
      if (!stopped) {
        storage.snapshot = {
          scannedAt: Number.isFinite(result.scannedAt) ? result.scannedAt : undefined,
          pluginCacheBytes: Number.isFinite(result.pluginCacheBytes) ? result.pluginCacheBytes : 0,
          incomplete: Array.isArray(result.errors) && result.errors.length > 0,
          categories: result.categories
            .filter((category) => STORAGE_CATEGORIES.has(category?.id))
            .map((category) => ({
              id: category.id,
              bytes: Number.isFinite(category.bytes) ? category.bytes : 0,
              fileCount: Number.isFinite(category.fileCount) ? category.fileCount : 0,
              exists: category.exists === true,
            })),
        };
      }
    } catch (error) {
      if (!stopped) storage.snapshotError = errorKey(error);
    } finally {
      if (!stopped) {
        storage.snapshotLoading = false;
        changed();
      }
    }
  }

  async function loadStorageSettings() {
    const storage = state.storage;
    if (stopped || storage.settingsLoading) return;
    storage.settingsLoading = true;
    storage.settingsError = undefined;
    storage.settingsSaved = false;
    changed();
    try {
      const result = await rpc(STORAGE_RPC, "settingsRead", {});
      if (!stopped) storage.settings = normalizeStorageSettings(result);
    } catch (error) {
      if (!stopped) storage.settingsError = errorKey(error);
    } finally {
      if (!stopped) {
        storage.settingsLoading = false;
        changed();
      }
    }
  }

  async function saveStorageSettings(nextSettings) {
    const storage = state.storage;
    if (stopped || storage.settingsBusy) return;
    storage.settingsBusy = true;
    storage.settingsError = undefined;
    storage.settingsSaved = false;
    changed();
    try {
      const result = await rpc(STORAGE_RPC, "settingsWrite", {
        settings: normalizeStorageSettings(nextSettings),
      });
      if (!stopped) {
        storage.settings = normalizeStorageSettings(result);
        storage.settingsSaved = true;
      }
    } catch (error) {
      if (!stopped) storage.settingsError = errorKey(error);
    } finally {
      if (!stopped) {
        storage.settingsBusy = false;
        changed();
      }
    }
  }

  async function loadStorageSchedule(refreshAfterLoad = false) {
    const storage = state.storage;
    if (stopped) return;
    if (storage.scheduleLoading) {
      if (refreshAfterLoad) storage.scheduleRefreshPending = true;
      return;
    }
    storage.scheduleLoading = true;
    storage.historyLoading = true;
    storage.scheduleError = undefined;
    storage.historyError = undefined;
    changed();
    try {
      const [scheduleResult, historyResult] = await Promise.allSettled([
        rpc(STORAGE_RPC, "scheduleRead", {}),
        rpc(STORAGE_RPC, "scheduleHistory", {}),
      ]);
      if (!stopped) {
        if (scheduleResult.status === "fulfilled") {
          storage.schedule = normalizeSchedule(scheduleResult.value);
        } else {
          storage.scheduleError = errorKey(scheduleResult.reason);
        }
        if (historyResult.status === "fulfilled" && Array.isArray(historyResult.value.runs)) {
          storage.history = historyResult.value.runs
            .filter((run) => run && typeof run === "object")
            .slice(-20);
        } else {
          storage.historyError = errorKey(
            historyResult.status === "rejected"
              ? historyResult.reason
              : { message: "invalid schedule history" },
          );
        }
      }
    } catch (error) {
      if (!stopped) {
        storage.scheduleError = errorKey(error);
      }
    } finally {
      if (!stopped) {
        storage.scheduleLoading = false;
        storage.historyLoading = false;
        const refreshPending = storage.scheduleRefreshPending;
        storage.scheduleRefreshPending = false;
        changed();
        if (refreshPending) void loadStorageSchedule();
      }
    }
  }

  async function saveSchedule(nextSchedule) {
    const storage = state.storage;
    if (stopped || storage.scheduleBusy || !storage.schedule) return;
    storage.scheduleBusy = true;
    storage.scheduleError = undefined;
    storage.scheduleSaved = false;
    changed();
    try {
      const normalized = normalizeSchedule({
        ...nextSchedule,
        lastRunAt: storage.schedule.lastRunAt,
      });
      const result = await rpc(STORAGE_RPC, "scheduleWrite", { schedule: normalized });
      if (!stopped) {
        storage.schedule = normalizeSchedule(result);
        storage.scheduleSaved = true;
      }
    } catch (error) {
      if (!stopped) storage.scheduleError = errorKey(error);
    } finally {
      if (!stopped) {
        storage.scheduleBusy = false;
        changed();
      }
    }
  }

  async function updateSchedule(patch) {
    const current = state.storage.schedule;
    if (!current || state.storage.scheduleBusy) return;
    const next = normalizeSchedule({
      ...current,
      ...patch,
      categories: patch.categories ? { ...current.categories, ...patch.categories } : current.categories,
      previewSeen: current.previewSeen,
      lastRunAt: current.lastRunAt,
    });
    await saveSchedule(next);
  }

  function cleanupSelection(preview, selectedItemIDs) {
    const selected = preview?.items.filter((item) => selectedItemIDs.has(item.id)) || [];
    return {
      items: selected,
      count: selected.length,
      bytes: selected.reduce((sum, item) => sum + item.bytes, 0),
    };
  }

  async function loadCleanupPreview() {
    const cleanup = state.storage.cleanup;
    if (stopped || cleanup.previewLoading || cleanup.executeBusy || cleanup.confirming) return false;
    const requestID = (cleanup.requestID || 0) + 1;
    cleanup.requestID = requestID;
    cleanup.previewLoading = true;
    cleanup.previewFresh = false;
    cleanup.previewError = undefined;
    cleanup.executeError = undefined;
    cleanup.selectedItemIDs = new Set();
    cleanup.result = undefined;
    changed();
    try {
      const result = normalizeCleanupPreview(await rpc(STORAGE_RPC, "cleanupPreview", {}));
      if (stopped || requestID !== cleanup.requestID) return false;
      cleanup.preview = result;
      cleanup.previewFresh = true;
      void loadStorageSchedule(true);
      return true;
    } catch (error) {
      if (!stopped && requestID === cleanup.requestID) cleanup.previewError = errorKey(error);
      return false;
    } finally {
      if (!stopped && requestID === cleanup.requestID) {
        cleanup.previewLoading = false;
        changed();
      }
    }
  }

  function openCleanupDialog() {
    if (typeof dialog?.Open !== "function") return;
    const cleanup = state.storage.cleanup;
    cleanup.previewError = undefined;
    cleanup.executeError = undefined;
    cleanup.result = undefined;
    void loadCleanupPreview();
    dialog.Open(CLEANUP_DIALOG);
  }

  async function executeCleanupSelection() {
    const cleanup = state.storage.cleanup;
    const preview = cleanup.preview;
    const selection = cleanupSelection(preview, cleanup.selectedItemIDs);
    if (
      stopped
      || !preview
      || !cleanup.previewFresh
      || cleanup.previewLoading
      || cleanup.confirming
      || cleanup.executeBusy
      || !selection.count
    ) return;
    const itemIDs = selection.items.map((item) => item.id);
    const selectionKey = itemIDs.join("\0");
    cleanup.confirming = true;
    changed();
    const confirmed = await confirmAction(
      translate("storage.cleanup.confirmTitle"),
      translate("storage.cleanup.confirmBody", {
        count: number(selection.count),
        size: storageBytes(selection.bytes),
      }),
      translate("storage.cleanup.confirmAction"),
      true,
    );
    cleanup.confirming = false;
    if (
      !confirmed
      || stopped
      || cleanup.preview !== preview
      || !cleanup.previewFresh
      || cleanup.selectedItemIDs.size !== itemIDs.length
      || [...cleanup.selectedItemIDs].sort().join("\0") !== [...itemIDs].sort().join("\0")
    ) {
      changed();
      return;
    }
    cleanup.executeBusy = true;
    cleanup.executeError = undefined;
    changed();
    try {
      const result = normalizeCleanupResult(await rpc(STORAGE_RPC, "cleanupExecute", {
        previewId: preview.previewId,
        itemIds: itemIDs,
      }));
      if (stopped || cleanup.preview !== preview || selectionKey !== itemIDs.join("\0")) return;
      cleanup.result = result;
      cleanup.previewFresh = false;
      cleanup.selectedItemIDs = new Set();
      void loadStorageSnapshot(true);
    } catch (error) {
      if (!stopped) {
        cleanup.executeError = errorKey(error);
        cleanup.previewFresh = false;
      }
    } finally {
      if (!stopped) {
        cleanup.executeBusy = false;
        changed();
      }
    }
  }

  function backupSelectionKey(selection = state.storage.backup.selection) {
    return BACKUP_SELECTION_KEYS.map((key) => selection[key] === true ? "1" : "0").join("");
  }

  function backupBusy(backup = state.storage.backup) {
    return backup.folderBusy || backup.estimateBusy || backup.confirming || backup.startBusy;
  }

  function resetBackupEstimate(backup = state.storage.backup) {
    backup.estimate = undefined;
    backup.estimateSelectionKey = undefined;
    backup.estimateStale = false;
  }

  function openBackupDialog(directory) {
    if (typeof dialog?.Open !== "function") return;
    const backup = state.storage.backup;
    backup.folderBusy = false;
    backup.estimateBusy = false;
    backup.estimateStale = false;
    backup.estimate = undefined;
    backup.estimateSelectionKey = undefined;
    backup.destinationID = undefined;
    backup.folderSelected = false;
    backup.folderRelativePath = undefined;
    backup.selection = { ...DEFAULT_BACKUP_SELECTION };
    backup.secretsAcknowledged = false;
    backup.confirming = false;
    backup.startBusy = false;
    backup.started = false;
    backup.error = undefined;
    changed();
    dialog.Open(BACKUP_DIALOG, { directory: typeof directory === "string" ? directory : "" });
  }

  async function chooseBackupFolder(directory) {
    const backup = state.storage.backup;
    if (stopped || backupBusy()) return;
    backup.error = undefined;
    backup.folderSelected = false;
    backup.destinationID = undefined;
    backup.folderRelativePath = undefined;
    resetBackupEstimate(backup);
    if (typeof directory !== "string" || !directory.trim()) {
      backup.error = "storage.backup.workspaceRequired";
      changed();
      return;
    }
    if (
      typeof workspace?.PickDirectoryAsync !== "function"
      || typeof workspace?.Relative !== "function"
    ) {
      backup.error = "storage.backup.pickerUnavailable";
      changed();
      return;
    }
    backup.folderBusy = true;
    changed();
    try {
      let selectedPath;
      try {
        selectedPath = await workspace.PickDirectoryAsync({
          title: translate("storage.backup.chooseFolderTitle"),
        });
      } catch {
        backup.error = "storage.backup.folderFailed";
        return;
      }
      if (stopped || selectedPath == null) return;
      if (typeof selectedPath !== "string" || !selectedPath.trim()) {
        backup.error = "storage.backup.folderFailed";
        return;
      }
      let relativePath;
      try {
        relativePath = workspace.Relative(selectedPath, directory);
      } catch {
        backup.error = "storage.backup.folderFailed";
        return;
      }
      if (!isSafeWorkspaceRelativePath(relativePath)) {
        backup.error = "storage.backup.folderOutsideWorkspace";
        return;
      }
      const result = await rpc(STORAGE_RPC, "backupDestination", {
        workspaceRelativePath: relativePath,
      });
      const destinationID = result?.destinationId;
      if (!isSafeOpaqueID(destinationID)) throw { message: "invalid destination token" };
      if (!stopped) {
        backup.destinationID = destinationID;
        backup.folderRelativePath = relativePath;
        backup.folderSelected = true;
        backup.error = undefined;
      }
    } catch (error) {
      if (!stopped) backup.error = errorKey(error);
    } finally {
      if (!stopped) {
        backup.folderBusy = false;
        changed();
      }
    }
  }

  function updateBackupSelection(key, value) {
    const backup = state.storage.backup;
    if (!BACKUP_SELECTION_KEYS.includes(key) || backupBusy()) return;
    backup.selection = { ...backup.selection, [key]: value === true };
    if (key === "secrets") backup.secretsAcknowledged = false;
    backup.error = undefined;
    resetBackupEstimate(backup);
    changed();
  }

  async function estimateBackup() {
    const backup = state.storage.backup;
    if (
      stopped
      || backupBusy()
      || !backup.destinationID
      || !BACKUP_SELECTION_KEYS.some((key) => backup.selection[key])
      || (backup.selection.secrets && !backup.secretsAcknowledged)
    ) return;
    const requestID = (backup.estimateRequestID || 0) + 1;
    backup.estimateRequestID = requestID;
    const destinationID = backup.destinationID;
    const selection = { ...backup.selection };
    const selectionKey = backupSelectionKey(selection);
    backup.estimateBusy = true;
    backup.estimateStale = !!backup.estimate;
    backup.error = undefined;
    changed();
    try {
      const estimate = normalizeBackupEstimate(await rpc(STORAGE_RPC, "backupEstimate", {
        selection,
        destinationId: destinationID,
      }));
      if (stopped || requestID !== backup.estimateRequestID) return;
      backup.estimate = estimate;
      backup.estimateSelectionKey = selectionKey;
      backup.estimateStale = false;
    } catch (error) {
      if (!stopped && requestID === backup.estimateRequestID) {
        backup.error = errorKey(error);
        backup.estimateStale = !!backup.estimate;
      }
    } finally {
      if (!stopped && requestID === backup.estimateRequestID) {
        backup.estimateBusy = false;
        changed();
      }
    }
  }

  async function startBackup() {
    const backup = state.storage.backup;
    const selection = { ...backup.selection };
    const selectionKey = backupSelectionKey(selection);
    const destinationID = backup.destinationID;
    const estimate = backup.estimate;
    if (
      stopped
      || backupBusy()
      || !backup.folderSelected
      || !isSafeOpaqueID(destinationID)
      || !estimate
      || backup.estimateStale
      || backup.estimateSelectionKey !== selectionKey
      || estimate.errors.length
      || (selection.secrets && !backup.secretsAcknowledged)
    ) return;
    backup.confirming = true;
    changed();
    const confirmed = await confirmAction(
      translate("storage.backup.confirmTitle"),
      translate("storage.backup.confirmBody", {
        size: storageBytes(estimate.estimatedBytes),
        count: number(estimate.fileCount),
        path: backup.folderRelativePath,
      }),
      translate("storage.backup.confirmAction"),
      false,
    );
    backup.confirming = false;
    if (
      !confirmed
      || stopped
      || backup.destinationID !== destinationID
      || backup.estimate !== estimate
      || backupSelectionKey() !== selectionKey
    ) {
      changed();
      return;
    }
    backup.startBusy = true;
    backup.error = undefined;
    changed();
    try {
      const result = await rpc(STORAGE_RPC, "backupStart", {
        selection,
        destinationId: destinationID,
      });
      if (stopped) return;
      if (result.started !== true) {
        backup.error = "storage.backup.startFailed";
        return;
      }
      backup.started = true;
      resetBackupEstimate(backup);
    } catch (error) {
      if (!stopped) backup.error = errorKey(error);
    } finally {
      if (!stopped) {
        backup.startBusy = false;
        changed();
      }
    }
  }

  function openPanel(id, sessionId) {
    if (!layout?.OpenPanel) return;
    layout.OpenPanel(id, sessionId ? { sessionId } : undefined);
  }
  function openSettings() {
    if (layout?.OpenSettings) layout.OpenSettings(SETTINGS_PAGE);
  }

  function header(title, description) {
    return ui.col({ gap: 4 }, [
      ui.text(title, { size: 20, weight: "semibold", color: "text-strong", role: "heading" }),
      ui.text(description, { color: "text-weak", wrap: true }),
    ]);
  }
  function errorText(key, stale = false) {
    return key
      ? ui.text(translate(key), {
        color: stale ? "status-warning" : "status-danger",
        role: stale ? "status" : "alert",
        wrap: true,
      })
      : undefined;
  }
  function retryButton(view, text, callback, loading = false) {
    return ui.button({
      text,
      icon: "refresh-cw",
      variant: "neutral",
      size: "normal",
      loading,
      onPress: handler(view, callback),
    });
  }
  function disclosureButton(view, textKey, expanded, onPress) {
    return ui.button({
      text: translate(textKey),
      icon: expanded ? "chevron-up" : "chevron-down",
      variant: "ghost",
      size: "normal",
      pressed: expanded,
      onPress: handler(view, onPress),
    });
  }
  function settingsRow(view, id, title, description, control) {
    return ui.settingsRow({ id, title, description }, control);
  }

  function renderAnalyticsMetrics() {
    const totals = analyticsMetricTotals();
    const metrics = [
      [translate("provider.analytics.cost"), number(totals.cost, { style: "currency", currency: "USD", maxFraction: 4 })],
      [translate("provider.analytics.tokens"), number(totals.tokens, { notation: "compact", maxFraction: 1 })],
      [translate("provider.analytics.sessions"), totals.sessions === undefined ? "—" : number(totals.sessions, { notation: "compact", maxFraction: 1 })],
      [translate("provider.analytics.requests"), number(totals.requests, { notation: "compact", maxFraction: 1 })],
    ];
    return ui.col(
      { gap: 8 },
      metrics.map(([label, value]) => ui.frame(
        { pad: 12, gap: 4, border: "border-weak", radius: 8, fill: "surface-1" },
        [
          ui.text(label, { color: "text-weak" }),
          ui.text(value, { color: "text-strong", weight: "semibold", tabular: true, wrap: true }),
        ],
      )),
    );
  }

  function renderAnalyticsBody(view) {
    const analytics = state.analytics;
    const stats = analytics.stats;
    const visibleModels = analyticsModels();
    const modelDays = (stats?.modelDays || []).filter((model) =>
      analytics.providerID === "all" || model?.model?.providerID === analytics.providerID,
    );
    const daily = analytics.providerID !== "all" && modelDays.length
      ? modelDays.reduce((days, model) => {
        const current = days.get(model.date) || 0;
        days.set(model.date, current + (Number(model.steps) || 0));
        return days;
      }, new Map())
      : new Map((stats?.activity || []).map((day) => [day.date, day.steps]));
    const dailyRows = [...daily.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-14);
    const providerIDs = [...new Set((stats?.models || []).map((model) => model?.model?.providerID).filter(Boolean))].sort();
    const sessions = Array.isArray(stats?.sessionOptions) ? stats.sessionOptions : [];

    const filters = ui.col({ gap: 8 }, [
      settingsRow(
        view,
        "provider-analytics-range",
        translate("provider.analytics.range"),
        undefined,
        ui.select({
          label: translate("provider.analytics.range"),
          value: analytics.range,
          options: ANALYTICS_RANGES.map((range) => ({
            value: range,
            label: translate(`provider.analytics.range.${range}`),
          })),
          onChange: handler(view, (event) => {
            void loadAnalytics(event?.value || analytics.range, analytics.sessionID);
          }),
        }),
      ),
      settingsRow(
        view,
        "provider-analytics-provider",
        translate("provider.analytics.provider"),
        undefined,
        ui.select({
          label: translate("provider.analytics.provider"),
          value: analytics.providerID,
          options: [
            { value: "all", label: translate("provider.analytics.allProviders") },
            ...providerIDs.map((id) => ({ value: id, label: id })),
          ],
          onChange: handler(view, (event) => {
            analytics.providerID = event?.value || "all";
            changed();
          }),
        }),
      ),
      settingsRow(
        view,
        "provider-analytics-session",
        translate("provider.analytics.session"),
        undefined,
        ui.select({
          label: translate("provider.analytics.session"),
          value: analytics.sessionID,
          options: [
            { value: "", label: translate("provider.analytics.allSessions") },
            ...sessions.map((session) => ({
              value: String(session.id || ""),
              label: String(session.title || session.id || ""),
            })).filter((option) => option.value),
          ],
          onChange: handler(view, (event) => {
            void loadAnalytics(analytics.range, event?.value || "");
          }),
        }),
      ),
    ]);

    if (!stats) {
      return ui.col({ gap: 12 }, [
        analytics.loading
          ? ui.row({ gap: 8, align: "center" }, [
            ui.loader({ label: translate("state.loading") }),
            ui.text(translate("provider.analytics.loading"), { color: "text-weak", role: "status" }),
          ])
          : errorText(analytics.error),
        analytics.error ? retryButton(view, translate("provider.analytics.retry"), () => loadAnalytics()) : undefined,
      ]);
    }

    const detailRows = visibleModels
      .filter((model) => model && model.model)
      .slice()
      .sort((a, b) => (Number(b.cost) || 0) - (Number(a.cost) || 0))
      .map((model, index) => ui.col({ key: `analytics-model-${model.model.providerID}-${model.model.id}-${index}`, gap: 4 }, [
        ui.row({ gap: 8, align: "center", justify: "between", wrap: true }, [
          ui.col({ gap: 2, grow: 1, minW: 120 }, [
            ui.text(String(model.model.id || translate("provider.unknown")), {
              color: "text-strong",
              weight: "medium",
              wrap: true,
              selectable: true,
            }),
            ui.text(String(model.model.providerID || translate("provider.unknown")), { color: "text-weak", wrap: true }),
          ]),
          ui.col({ gap: 2, align: "end" }, [
            ui.text(number(Number(model.cost) || 0, { style: "currency", currency: "USD", maxFraction: 4 }), {
              color: "text-base",
              tabular: true,
            }),
            ui.text(`${number(Number(model.steps) || 0, { notation: "compact", maxFraction: 1 })} · ${number(
              (Number(model.tokens?.input) || 0) + (Number(model.tokens?.output) || 0)
                + (Number(model.tokens?.reasoning) || 0) + (Number(model.tokens?.cache?.read) || 0)
                + (Number(model.tokens?.cache?.write) || 0),
              { notation: "compact", maxFraction: 1 },
            )}`, { color: "text-weak", tabular: true }),
            Number(model.unpricedTokens) > 0
              ? ui.text(translate("provider.analytics.unpriced", {
                count: Number(model.unpricedTokens),
                formattedCount: number(Number(model.unpricedTokens), { notation: "compact", maxFraction: 1 }),
              }), { color: "text-weaker", wrap: true })
              : undefined,
          ]),
        ]),
        ...(index < visibleModels.length - 1 ? [ui.divider()] : []),
      ]));

    return ui.col({ gap: 16 }, [
      filters,
      analytics.loading
        ? ui.text(translate("provider.analytics.refreshing"), { color: "text-weak", role: "status" })
        : undefined,
      analytics.error
        ? ui.text(translate("provider.analytics.stale"), { color: "status-warning", role: "status", wrap: true })
        : undefined,
      renderAnalyticsMetrics(),
      ui.text(translate("provider.analytics.activity"), { color: "text-strong", weight: "medium", role: "heading" }),
      analytics.providerID !== "all" && modelDays.length === 0
        ? ui.text(translate("provider.analytics.activityUnavailable"), { color: "text-weak", wrap: true })
        : dailyRows.length
          ? ui.col({ gap: 0 }, dailyRows.map(([day, steps], index) => ui.col({ key: `analytics-day-${day}`, gap: 8 }, [
            ui.row({ gap: 12, justify: "between", wrap: true, py: 6 }, [
              ui.text(String(day), { color: "text-base", tabular: true }),
              ui.text(translate("provider.analytics.steps", {
                count: Number(steps) || 0,
                steps: number(Number(steps) || 0),
              }), {
                color: "text-weak",
                tabular: true,
              }),
            ]),
            ...(index < dailyRows.length - 1 ? [ui.divider()] : []),
          ])))
          : ui.text(translate("provider.analytics.noActivity"), { color: "text-weak" }),
      ui.text(translate("provider.analytics.models"), { color: "text-strong", weight: "medium", role: "heading" }),
      detailRows.length
        ? ui.col({ gap: 8 }, detailRows)
        : ui.text(translate("provider.analytics.noModels"), { color: "text-weak" }),
      ui.text(translate("provider.analytics.costNote"), { color: "text-weaker", wrap: true }),
    ]);
  }

  function renderAnalyticsPanel(view) {
    return memo(view, PANEL.analytics, () => {
      const analytics = state.analytics;
      return ui.col(
        { w: "full", h: "full", pad: 16, gap: 16, fill: "bg-base", scrollY: true },
        [
          header(translate("provider.analytics.title"), translate("provider.analytics.description")),
          ui.row({ gap: 8, wrap: true }, [
            retryButton(
              view,
              translate("action.refresh"),
              () => loadAnalytics(analytics.range, analytics.sessionID),
              analytics.loading,
            ),
            ui.button({
              text: translate("action.settings"),
              icon: "settings",
              variant: "ghost",
              size: "normal",
              onPress: handler(view, openSettings),
            }),
          ]),
          state.analytics.stats
            ? renderAnalyticsBody(view)
            : state.analytics.loading
              ? renderAnalyticsBody(view)
              : ui.col({ gap: 8 }, [
                ui.text(translate("provider.analytics.noUsage"), { color: "text-weak" }),
                errorText(state.analytics.error),
                state.analytics.error
                  ? retryButton(view, translate("provider.analytics.retry"), () => loadAnalytics())
                  : undefined,
              ]),
        ],
      );
    });
  }

  function renderProviderSettings(view) {
    const options = providerOptions();
    const providerState = state.providers;
    const rows = [];
    if (providerState.loading) {
      rows.push(ui.row({ gap: 8, align: "center" }, [
        ui.loader({ label: translate("state.loading") }),
        ui.text(translate("state.loading"), { color: "text-weak", role: "status" }),
      ]));
    }
    if (providerState.error) {
      rows.push(errorText(providerState.error, Boolean(providerState.accounts)));
    }
    rows.push(ui.button({
      text: translate("action.refresh"),
      icon: "refresh-cw",
      variant: "neutral",
      size: "normal",
      loading: providerState.loading,
      disabled: providerState.loading,
      onPress: handler(view, () => loadProviders(true)),
    }));
    if (providerState.accounts && options.length === 0) {
      rows.push(ui.text(translate("provider.empty"), { color: "text-weak", role: "status" }));
    }
    for (const provider of options) {
      rows.push(settingsRow(
        view,
        `provider-pref-${provider.id}`,
        provider.name,
        undefined,
        ui.switch({
          label: translate("provider.preferences.show", { provider: provider.name }),
          checked: providerSelected(provider.id),
          onChange: handler(view, (event) => setProviderSelected(provider.id, event?.checked === true)),
        }),
      ));
    }
    return ui.col({ gap: 12 }, [
      ui.text(translate("provider.preferences.description"), { color: "text-weak", wrap: true }),
      ui.settingsList({ w: "full" }, rows),
    ]);
  }

  function renderFailoverSettings(view) {
    const providers = providerOptions();
    const failover = state.failover;
    const rows = [];
    if (failover.loading && !failover.policies.length) {
      rows.push(ui.row({ gap: 8, align: "center" }, [
        ui.loader({ label: translate("state.loading") }),
        ui.text(translate("state.loading"), { color: "text-weak", role: "status" }),
      ]));
    }
    if (failover.error) {
      rows.push(errorText(failover.error, failover.policies.length > 0));
      rows.push(retryButton(view, translate("action.refresh"), () => loadFailover(), failover.loading));
    }
    if (!failover.error && providers.length === 0 && state.providers.accounts) {
      rows.push(ui.text(translate("provider.failover.noProviders"), { color: "text-weak", role: "status" }));
    }
    if (failover.capabilities?.sameProviderAccountBinding === false) {
      rows.push(ui.text(translate("provider.failover.sameProviderUnavailable"), {
        color: "status-warning",
        role: "status",
        wrap: true,
      }));
    }
    for (const provider of providers) {
      const policy = policyFor(provider.id);
      const busy = failover.busyProviders.has(provider.id);
      const controlsDisabled = busy || !failover.loaded;
      const canSwitchAccount = ["openai", "openrouter"].includes(provider.id);
      const canApplyFallback = failover.capabilities?.manualSessionModelRecovery !== false;
      const canPauseScheduled = failover.capabilities?.scheduledPauseAttribution !== false;
      const pendingPreset = failover.pendingPreset.has(provider.id);
      const effectiveMode = pendingPreset ? "preset" : policy.fallbackMode;
      const models = failover.capabilities?.automaticCrossProvider === false
        ? failover.models.filter((model) => normalizeProviderID(model.providerID) === provider.id)
        : failover.models;
      const savedDestination = policy.destination;
      const destinationAvailable = savedDestination && models.some((model) =>
        model.providerID === savedDestination.providerID && model.modelID === savedDestination.modelID,
      );
      const error = failover.errorsByProvider[provider.id];
      rows.push(ui.frame({ key: `failover-provider-${provider.id}`, pad: 12, gap: 12, border: "border-weak", radius: 8, fill: "surface-1" }, [
        ui.text(provider.name, { color: "text-strong", weight: "medium", role: "heading", wrap: true }),
        settingsRow(
          view,
          `failover-switch-${provider.id}`,
          translate("provider.failover.switchAccount", { provider: provider.name }),
          translate("provider.failover.switchDescription"),
          ui.switch({
            label: translate("provider.failover.switchAccount", { provider: provider.name }),
            checked: policy.accountSwitchEnabled === true,
            disabled: controlsDisabled || (!canSwitchAccount && !policy.accountSwitchEnabled),
            onChange: handler(view, (event) => void setAccountSwitch(provider.id, event?.checked === true)),
          }),
        ),
        !canSwitchAccount
          ? ui.text(translate("provider.failover.switchUnavailable"), {
            color: "text-weak",
            role: "status",
            wrap: true,
          })
          : undefined,
        settingsRow(
          view,
          `failover-mode-${provider.id}`,
          translate("provider.failover.mode", { provider: provider.name }),
          translate("provider.failover.description"),
          ui.select({
            label: translate("provider.failover.mode", { provider: provider.name }),
            value: effectiveMode,
            disabled: controlsDisabled || (!canApplyFallback && policy.fallbackMode === "stop"),
            options: [
              { value: "stop", label: translate("provider.failover.stop") },
              ...(canApplyFallback
                ? [
                  { value: "ask", label: translate("provider.failover.ask") },
                  { value: "preset", label: translate("provider.failover.preset") },
                ]
                : []),
            ],
            onChange: handler(view, (event) => void setFallbackMode(provider.id, event?.value)),
          }),
        ),
        !canApplyFallback
          ? ui.text(translate("provider.failover.recoveryUnavailable"), {
            color: "text-weak",
            role: "status",
            wrap: true,
          })
          : undefined,
        effectiveMode === "preset"
          ? ui.col({ gap: 8 }, [
            settingsRow(
              view,
              `failover-destination-${provider.id}`,
              translate("provider.failover.destination", { provider: provider.name }),
              savedDestination && !destinationAvailable
                ? translate("provider.failover.modelUnavailable")
                : models.length === 0
                  ? translate("provider.failover.noModels")
                  : translate("provider.failover.presetDescription"),
              ui.select({
                label: translate("provider.failover.destination", { provider: provider.name }),
                value: savedDestination ? encodeModel(savedDestination) : undefined,
                placeholder: translate("provider.failover.chooseModel"),
                disabled: controlsDisabled || models.length === 0,
                options: models.map((model) => ({ value: encodeModel(model), label: model.label })),
                onChange: handler(view, (event) => void setFailoverDestination(provider.id, event?.value)),
              }),
            ),
            ui.text(translate("provider.failover.presetDescription"), { color: "text-weak", wrap: true }),
          ])
          : undefined,
        settingsRow(
          view,
          `failover-pause-${provider.id}`,
          translate("provider.failover.pause", { provider: provider.name }),
          translate("provider.failover.pauseDescription"),
          ui.switch({
            label: translate("provider.failover.pause", { provider: provider.name }),
            checked: policy.pauseScheduledPrompts === true,
            disabled: controlsDisabled || (!canPauseScheduled && !policy.pauseScheduledPrompts),
            onChange: handler(view, (event) => void setPauseScheduled(provider.id, event?.checked === true)),
          }),
        ),
        !canPauseScheduled
          ? ui.text(translate("provider.failover.pauseUnavailable"), {
            color: "text-weak",
            role: "status",
            wrap: true,
          })
          : undefined,
        errorText(error),
        failover.successByProvider[provider.id]
          ? ui.text(translate("provider.failover.saved"), { color: "status-success", role: "status" })
          : undefined,
      ]));
    }
    return ui.col({ gap: 12 }, [
      ui.text(translate("provider.failover.description"), { color: "text-weak", wrap: true }),
      ui.settingsList({ w: "full" }, rows),
    ]);
  }

  function renderStorageSummary(view) {
    const storage = state.storage;
    const snapshot = storage.snapshot;
    if (!snapshot) {
      if (storage.snapshotLoading) {
        return ui.row({ gap: 8, align: "center" }, [
          ui.loader({ label: translate("state.loading") }),
          ui.text(translate("storage.management.loading"), { color: "text-weak", role: "status" }),
        ]);
      }
      return ui.col({ gap: 8 }, [
        errorText(storage.snapshotError),
        ui.text(
          storage.snapshotError ? translate("storage.unavailableEmpty") : translate("storage.management.empty"),
          { color: "text-weak" },
        ),
      ]);
    }
    const categories = snapshot.categories
      .filter((category) => category.exists)
      .slice()
      .sort((a, b) => b.bytes - a.bytes);
    const total = snapshot.pluginCacheBytes + categories.reduce((sum, category) => sum + category.bytes, 0);
    return ui.col({ gap: 12 }, [
      storage.snapshotError
        ? ui.text(translate("storage.management.refreshStale"), { color: "status-warning", role: "status", wrap: true })
        : undefined,
      ui.frame({ pad: 12, gap: 4, border: "border-weak", radius: 8, fill: "surface-1" }, [
        ui.text(translate("storage.management.total"), { color: "text-weak" }),
        ui.text(storageBytes(total), { color: "text-strong", size: 20, weight: "semibold", tabular: true }),
      ]),
      snapshot.scannedAt
        ? ui.text(translate("storage.scannedAt", { time: date(snapshot.scannedAt) }), { color: "text-weaker", wrap: true })
        : undefined,
      snapshot.incomplete
        ? ui.text(translate("storage.management.incomplete"), { color: "status-warning", role: "status", wrap: true })
        : undefined,
      disclosureButton(
        view,
        `storage.management.${storage.expandedInventory ? "hideBreakdown" : "showBreakdown"}`,
        storage.expandedInventory,
        () => {
          storage.expandedInventory = !storage.expandedInventory;
          changed();
        },
      ),
      storage.expandedInventory
        ? ui.col({ gap: 8 }, [
          ui.text(translate("storage.breakdown"), { color: "text-strong", weight: "medium", role: "heading" }),
          ui.settingsList(
            { w: "full" },
            [
              settingsRow(
                undefined,
                "storage-plugin-cache",
                translate("storage.pluginCache"),
                undefined,
                ui.text(storageBytes(snapshot.pluginCacheBytes), { color: "text-base", tabular: true }),
              ),
              ...categories.map((category) => settingsRow(
                undefined,
                `storage-category-${category.id}`,
                translate(`storage.category.${category.id}`),
                translate("storage.files", { count: category.fileCount }),
                ui.text(storageBytes(category.bytes), { color: "text-base", tabular: true }),
              )),
            ],
          ),
        ])
        : undefined,
    ]);
  }

  function storageControlRows(view) {
    const storage = state.storage;
    return storage.settings ? retentionRows(view, storage.settings) : [];
  }

  function storageSettingsNotice(view) {
    const storage = state.storage;
    if (!storage.settings) {
      if (storage.settingsLoading) {
        return ui.row({ gap: 8, align: "center" }, [
          ui.loader({ label: translate("state.loading") }),
          ui.text(translate("state.loading"), { color: "text-weak", role: "status" }),
        ]);
      }
      return storage.settingsError
        ? ui.col({ gap: 8 }, [
          errorText(storage.settingsError),
          retryButton(view, translate("storage.common.retry"), () => loadStorageSettings(), storage.settingsLoading),
        ])
        : undefined;
    }
    if (storage.settingsError) {
      return ui.col({ gap: 8 }, [
        ui.text(translate("storage.retention.stale"), { color: "status-warning", role: "status", wrap: true }),
        retryButton(view, translate("storage.common.retry"), () => loadStorageSettings(), storage.settingsLoading),
      ]);
    }
    if (storage.settingsBusy) {
      return ui.text(translate("storage.retention.saving"), { color: "text-weak", role: "status" });
    }
    if (storage.settingsSaved) {
      return ui.text(translate("storage.retention.saved"), { color: "status-success", role: "status" });
    }
    return undefined;
  }

  function retentionRows(view, settings) {
    const storage = state.storage;
    /** @type {Array<["keepGenerations" | "toolOutputDays" | "logDays" | "logCapMB", string, number[]]>} */
    const definitions = [
      ["keepGenerations", "storage.retention.keepGenerations", [1, 2, 3, 4, 5]],
      ["toolOutputDays", "storage.retention.toolOutputDays", [1, 7, 14, 30, 60, 90, 180, 365, 730, 3650]],
      ["logDays", "storage.retention.logDays", [1, 7, 14, 30, 60, 90, 180, 365, 730, 3650]],
      ["logCapMB", "storage.retention.logCap", [1, 10, 50, 100, 250, 500, 1000, 2000, 5000, 10000]],
    ];
    return definitions.map(([field, key, values]) => settingsRow(
      view,
      `storage-retention-${field}`,
      translate(key),
      undefined,
      ui.select({
        label: translate(key),
        value: String(settings[field]),
        disabled: storage.settingsBusy,
        options: [...new Set([...values, settings[field]])]
          .sort((a, b) => a - b)
          .map((value) => ({ value: String(value), label: String(value) })),
        onChange: handler(view, (event) => {
          const value = Number(event?.value);
          if (!values.includes(value)) return;
          void saveStorageSettings({ ...settings, [field]: value });
        }),
      }),
    ));
  }

  function scheduleStatusText(schedule) {
    if (!schedule.enabled) return translate("storage.schedule.disabled");
    if (schedule.lastRunAt == null) return translate("storage.schedule.due");
    const nextRun = schedule.lastRunAt + 7 * DAY;
    return translate("storage.schedule.nextRun", { time: date(nextRun) });
  }

  async function setScheduleEnabled(enabled) {
    const current = state.storage.schedule;
    if (!current) return;
    await updateSchedule({ enabled });
  }

  async function setScheduleMode(mode) {
    const current = state.storage.schedule;
    if (!current || !["report", "auto"].includes(mode)) return;
    await updateSchedule({ mode });
  }

  async function setScheduleCategory(category, enabled) {
    const current = state.storage.schedule;
    if (
      !current
      || !CLEANUP_CATEGORIES.includes(category)
      || current.previewSeen[category] !== true
    ) return;
    await updateSchedule({ categories: { [category]: enabled === true } });
  }

  function renderStorageSettings(view) {
    const storage = state.storage;
    const schedule = storage.schedule;
    const scheduleRows = [];
    if (schedule) {
      scheduleRows.push(settingsRow(
        view,
        "storage-schedule-enabled",
        translate("storage.schedule.enabled"),
        scheduleStatusText(schedule),
        ui.switch({
          label: translate("storage.schedule.enabled"),
          checked: schedule.enabled,
          disabled: storage.scheduleBusy,
          onChange: handler(view, (event) => void setScheduleEnabled(event?.checked === true)),
        }),
      ));
      scheduleRows.push(settingsRow(
        view,
        "storage-schedule-mode",
        translate("storage.schedule.mode"),
        undefined,
        ui.select({
          label: translate("storage.schedule.mode"),
          value: schedule.mode,
          disabled: storage.scheduleBusy,
          options: [
            { value: "report", label: translate("storage.schedule.report") },
            { value: "auto", label: translate("storage.schedule.auto") },
          ],
          onChange: handler(view, (event) => void setScheduleMode(event?.value)),
        }),
      ));
      scheduleRows.push(...CLEANUP_CATEGORIES.map((category) => {
        const previewSeen = schedule.previewSeen[category] === true;
        return settingsRow(
          view,
          `storage-schedule-category-${category}`,
          translate(`storage.cleanup.${category}`),
          translate(previewSeen
            ? schedule.categories[category]
              ? "storage.schedule.categoryIncluded"
              : "storage.schedule.categoryExcluded"
            : "storage.schedule.autoUnavailable"),
          ui.switch({
            label: translate(`storage.cleanup.${category}`),
            checked: schedule.categories[category],
            disabled: storage.scheduleBusy || !previewSeen,
            onChange: handler(view, (event) =>
              void setScheduleCategory(category, event?.checked === true)),
          }),
        );
      }));
    }

    const runs = Array.isArray(storage.history) ? storage.history.slice().reverse() : [];
    const historyRows = storage.history
      ? [
        storage.historyError
          ? ui.text(translate("storage.schedule.historyFailed"), { color: "status-warning", role: "status", wrap: true })
          : undefined,
        ...(runs.length
        ? runs.slice(0, 10).map((run, index) => settingsRow(
          view,
          `storage-history-${run.ranAt || index}`,
          date(Number(run.ranAt) || 0),
          scheduleAuditSummary(run),
          ui.text(storageBytes(Number(run.freedBytes) || 0), { color: "text-base", tabular: true }),
        ))
        : [ui.text(translate("storage.schedule.historyEmpty"), { color: "text-weak", role: "status" })]),
      ]
      : [];

    return ui.col({ gap: 16 }, [
      ui.row({ gap: 8, justify: "between", align: "center", wrap: true }, [
        ui.text(translate("storage.retention.title"), { color: "text-strong", weight: "medium", role: "heading" }),
        disclosureButton(
          view,
          `storage.retention.${storage.expandedRetention ? "hide" : "show"}`,
          storage.expandedRetention,
          () => {
            storage.expandedRetention = !storage.expandedRetention;
            changed();
          },
        ),
      ]),
      storageSettingsNotice(view),
      storage.expandedRetention && storage.settings
        ? ui.settingsList({ w: "full" }, storageControlRows(view))
        : undefined,
      ui.row({ gap: 8, justify: "between", align: "center", wrap: true }, [
        ui.text(translate("storage.schedule.title"), { color: "text-strong", weight: "medium", role: "heading" }),
        disclosureButton(
          view,
          `storage.schedule.${storage.expandedSchedule ? "hide" : "show"}`,
          storage.expandedSchedule,
          () => {
            storage.expandedSchedule = !storage.expandedSchedule;
            changed();
          },
        ),
      ]),
      !schedule
        ? storage.scheduleLoading
          ? ui.row({ gap: 8, align: "center" }, [
            ui.loader({ label: translate("state.loading") }),
            ui.text(translate("state.loading"), { color: "text-weak", role: "status" }),
          ])
          : storage.scheduleError
            ? ui.col({ gap: 8 }, [
              errorText(storage.scheduleError),
              retryButton(view, translate("storage.common.retry"), () => loadStorageSchedule(), storage.scheduleLoading),
            ])
            : undefined
        : ui.col({ gap: 8 }, [
          ui.text(scheduleStatusText(schedule), { color: "text-weak", role: "status", wrap: true }),
          storage.scheduleError
            ? ui.text(translate("storage.schedule.stale"), { color: "status-warning", role: "status", wrap: true })
            : undefined,
          storage.scheduleError
            ? retryButton(view, translate("storage.common.retry"), () => loadStorageSchedule(), storage.scheduleLoading)
            : undefined,
          storage.scheduleBusy ? ui.text(translate("storage.retention.saving"), { color: "text-weak", role: "status" }) : undefined,
          storage.scheduleSaved ? ui.text(translate("storage.schedule.saved"), { color: "status-success", role: "status" }) : undefined,
        ]),
      storage.expandedSchedule && schedule
        ? ui.settingsList({ w: "full" }, scheduleRows)
        : undefined,
      ui.row({ gap: 8, justify: "between", align: "center", wrap: true }, [
        ui.text(translate("storage.schedule.history"), { color: "text-strong", weight: "medium", role: "heading" }),
        disclosureButton(
          view,
          `storage.schedule.history.${storage.expandedHistory ? "hide" : "show"}`,
          storage.expandedHistory,
          () => {
            storage.expandedHistory = !storage.expandedHistory;
            changed();
          },
        ),
      ]),
      !storage.history
        ? storage.historyLoading
          ? ui.row({ gap: 8, align: "center" }, [
            ui.loader({ label: translate("state.loading") }),
            ui.text(translate("storage.schedule.historyLoading"), { color: "text-weak", role: "status" }),
          ])
          : storage.historyError
            ? ui.col({ gap: 8 }, [
              errorText(storage.historyError),
              retryButton(view, translate("storage.common.retry"), () => loadStorageSchedule(), storage.historyLoading),
            ])
            : undefined
        : storage.historyError
          ? ui.text(translate("storage.schedule.historyFailed"), {
            color: "status-warning",
            role: "status",
            wrap: true,
          })
          : undefined,
      storage.expandedHistory && storage.history
        ? ui.settingsList({ w: "full" }, historyRows)
        : undefined,
    ]);
  }

  function renderCleanupDialog(view) {
    return memo(view, CLEANUP_DIALOG, () => {
      const cleanup = state.storage.cleanup;
      const preview = cleanup.preview;
      const selection = cleanupSelection(preview, cleanup.selectedItemIDs);
      const locked = cleanup.previewLoading || cleanup.confirming || cleanup.executeBusy || !cleanup.previewFresh;
      const selectedBytes = storageBytes(selection.bytes);
      const selectedStatus = translate("storage.cleanup.selected", {
        count: number(selection.count),
        size: selectedBytes,
      });
      const body = [];
      if (cleanup.previewLoading) {
        body.push(ui.row({ gap: 8, align: "center" }, [
          ui.loader({ label: translate("state.loading") }),
          ui.text(translate("storage.cleanup.loading"), { color: "text-weak", role: "status" }),
        ]));
      }
      if (cleanup.previewError) {
        body.push(ui.text(translate("storage.cleanup.failed"), { color: "status-danger", role: "alert", wrap: true }));
      }
      if (cleanup.executeError) {
        body.push(ui.text(translate("storage.cleanup.executeFailed"), { color: "status-danger", role: "alert", wrap: true }));
      }
      if (cleanup.preview && !cleanup.previewFresh && !cleanup.result && !cleanup.previewLoading) {
        body.push(ui.text(translate("storage.cleanup.stale"), { color: "status-warning", role: "status", wrap: true }));
      }
      if (cleanup.result) {
        body.push(ui.text(translate("storage.cleanup.complete", {
          deleted: number(cleanup.result.deleted),
          skipped: number(cleanup.result.skipped),
          failed: number(cleanup.result.failed),
          size: storageBytes(cleanup.result.totalFreedBytes),
        }), { color: cleanup.result.failed ? "status-warning" : "status-success", role: "status", wrap: true }));
      } else if (preview && (cleanup.previewFresh || cleanup.previewLoading)) {
        if (preview.items.length) {
          body.push(ui.text(translate("storage.cleanup.total"), { color: "text-weak" }));
          body.push(ui.text(`${storageBytes(preview.totalBytes)} · ${number(preview.items.length)}`, {
            color: "text-strong",
            weight: "semibold",
            tabular: true,
          }));
          body.push(ui.text(translate("storage.scannedAt", { time: date(preview.generatedAt) }), {
            color: "text-weaker",
            wrap: true,
          }));
          if (!cleanup.previewLoading && cleanup.previewFresh) {
            body.push(ui.row({ gap: 8, wrap: true }, [
              ui.button({
                text: translate("storage.cleanup.selectAll"),
                variant: "neutral",
                size: "normal",
                disabled: locked || selection.count === preview.items.length,
                onPress: handler(view, () => {
                  cleanup.selectedItemIDs = new Set(preview.items.map((item) => item.id));
                  changed();
                }),
              }),
              ui.button({
                text: translate("storage.cleanup.selectNone"),
                variant: "neutral",
                size: "normal",
                disabled: locked || selection.count === 0,
                onPress: handler(view, () => {
                  cleanup.selectedItemIDs = new Set();
                  changed();
                }),
              }),
            ]));
            body.push(ui.col({ w: "full", gap: 8 }, preview.items.map((item, index) => {
              const category = translate(`storage.cleanup.${item.category}`);
              const description = [
                translate(item.reasonKey),
                storageBytes(item.bytes),
                translate("storage.cleanup.ageDays", {
                  days: number(Math.floor(Math.max(0, item.ageMs) / DAY)),
                }),
              ].join(" · ");
              return ui.checkbox({
                key: item.id,
                text: category,
                description,
                label: translate("storage.cleanup.selectItem", { category: `${category} ${number(index + 1)}` }),
                checked: cleanup.selectedItemIDs.has(item.id),
                disabled: locked,
                onChange: handler(view, (event) => {
                  if (locked || cleanup.preview !== preview) return;
                  const next = new Set(cleanup.selectedItemIDs);
                  if (event?.checked === true) next.add(item.id);
                  else next.delete(item.id);
                  cleanup.selectedItemIDs = next;
                  changed();
                }),
              });
            })));
            body.push(ui.text(selectedStatus, {
              color: selection.count ? "text-strong" : "text-weak",
              role: "status",
              tabular: true,
            }));
          } else if (!cleanup.previewLoading) {
            body.push(ui.text(selectedStatus, { color: "text-weak", role: "status", tabular: true }));
          }
        } else if (cleanup.previewFresh) {
          body.push(ui.text(translate("storage.cleanup.empty"), { color: "text-weak", role: "status", wrap: true }));
        }
      }
      const footer = cleanup.result
        ? [
          ui.button({
            text: translate("storage.cleanup.done"),
            variant: "contrast",
            size: "normal",
            onPress: handler(view, () => dialog?.Close?.()),
          }),
        ]
        : [
          ui.button({
            text: translate("storage.cleanup.close"),
            variant: "neutral",
            size: "normal",
            disabled: cleanup.confirming || cleanup.executeBusy,
            onPress: handler(view, () => dialog?.Close?.()),
          }),
          cleanup.preview && !cleanup.result
            ? ui.button({
              text: translate("storage.cleanup.retry"),
              icon: "refresh-cw",
              variant: "neutral",
              size: "normal",
              loading: cleanup.previewLoading,
              disabled: cleanup.previewLoading || cleanup.confirming || cleanup.executeBusy,
              onPress: handler(view, () => void loadCleanupPreview()),
            })
            : undefined,
          ui.button({
            text: translate(cleanup.executeBusy ? "storage.cleanup.executing" : "storage.cleanup.deleteSelected"),
            icon: cleanup.executeBusy ? undefined : "trash-2",
            variant: "danger",
            size: "normal",
            loading: cleanup.executeBusy || cleanup.confirming,
            disabled: !cleanup.previewFresh || !selection.count || cleanup.previewLoading || cleanup.confirming || cleanup.executeBusy,
            onPress: handler(view, () => void executeCleanupSelection()),
          }),
        ];
      return ui.col({ w: "full", h: "full", gap: 0 }, [
        ui.col({ grow: 1, minH: 0, scrollY: true, gap: 12, py: 12 }, body),
        ui.divider(),
        ui.row({ gap: 8, justify: "between", align: "center", wrap: true, py: 12 }, footer),
      ]);
    });
  }

  function renderBackupDialog(view, props) {
    return memo(view, `${BACKUP_DIALOG}:${props?.data?.directory ? "scoped" : "unscoped"}`, () => {
      const backup = state.storage.backup;
      const selection = backup.selection;
      const hasSelection = BACKUP_SELECTION_KEYS.some((key) => selection[key] === true);
      const busy = backupBusy(backup);
      const estimateCurrent = !!backup.estimate
        && !backup.estimateStale
        && backup.estimateSelectionKey === backupSelectionKey(selection);
      const canEstimate = backup.folderSelected
        && isSafeOpaqueID(backup.destinationID)
        && hasSelection
        && (!selection.secrets || backup.secretsAcknowledged)
        && !busy
        && !backup.started;
      const canStart = canEstimate
        && estimateCurrent
        && backup.estimate.errors.length === 0;
      const directory = typeof props?.data?.directory === "string" ? props.data.directory : "";
      const body = [
        ui.text(translate("storage.backup.description"), { color: "text-weak", wrap: true }),
        !directory.trim()
          ? ui.text(translate("storage.backup.workspaceRequired"), { color: "status-warning", role: "status", wrap: true })
          : undefined,
        typeof workspace?.PickDirectoryAsync !== "function" || typeof workspace?.Relative !== "function"
          ? ui.text(translate("storage.backup.pickerUnavailable"), { color: "status-warning", role: "status", wrap: true })
          : undefined,
        backup.folderBusy
          ? ui.row({ gap: 8, align: "center" }, [
            ui.loader({ label: translate("state.loading") }),
            ui.text(translate("storage.backup.chooseFolder"), { color: "text-weak", role: "status" }),
          ])
          : backup.folderSelected
            ? ui.col({ gap: 4 }, [
              ui.text(translate("storage.backup.folderSelected"), { color: "status-success", role: "status", wrap: true }),
              ui.text(translate("storage.backup.folderPath", { path: backup.folderRelativePath }), {
                color: "text-weak",
                role: "status",
                wrap: true,
              }),
            ])
            : undefined,
        ui.button({
          text: translate("storage.backup.chooseFolder"),
          icon: "folder-open",
          variant: "neutral",
          size: "normal",
          loading: backup.folderBusy,
          disabled: busy || backup.started || !directory.trim()
            || typeof workspace?.PickDirectoryAsync !== "function"
            || typeof workspace?.Relative !== "function",
          onPress: handler(view, () => void chooseBackupFolder(directory)),
        }),
        backup.error
          ? ui.text(translate(backup.error), {
            color: "status-danger",
            role: "alert",
            wrap: true,
          })
          : undefined,
        ui.text(translate("storage.backup.selection"), { color: "text-strong", weight: "medium", role: "heading" }),
        ui.settingsList({ w: "full" }, BACKUP_SELECTION_KEYS.map((key) => ui.checkbox({
          key,
          text: translate(`storage.backup.${key}`),
          checked: selection[key] === true,
          disabled: busy || backup.started,
          onChange: handler(view, (event) => updateBackupSelection(key, event?.checked === true)),
        }))),
        selection.secrets
          ? ui.checkbox({
            text: translate("storage.backup.secretsAck"),
            checked: backup.secretsAcknowledged,
            disabled: busy || backup.started,
            onChange: handler(view, (event) => {
              if (busy || backup.started) return;
              backup.secretsAcknowledged = event?.checked === true;
              resetBackupEstimate(backup);
              changed();
            }),
          })
          : undefined,
        !hasSelection
          ? ui.text(translate("storage.backup.noSelection"), { color: "text-weak", role: "status" })
          : undefined,
        backup.estimateBusy
          ? ui.row({ gap: 8, align: "center" }, [
            ui.loader({ label: translate("state.loading") }),
            ui.text(translate("storage.backup.estimating"), { color: "text-weak", role: "status" }),
          ])
          : undefined,
        backup.estimate && estimateCurrent
          ? ui.col({ gap: 8 }, [
            ui.text(translate("storage.backup.estimateSummary", {
              count: number(backup.estimate.fileCount),
              size: storageBytes(backup.estimate.estimatedBytes),
            }), { color: "text-strong", role: "status", tabular: true, wrap: true }),
            ...backup.estimate.errors.map((key) => ui.text(translate(key), {
              color: "status-danger",
              role: "alert",
              wrap: true,
            })),
            ...backup.estimate.warnings.map((key) => ui.text(translate(key), {
              color: "status-warning",
              role: "status",
              wrap: true,
            })),
          ])
          : undefined,
        backup.estimate && backup.estimateStale
          ? ui.text(translate("storage.backup.estimateStale"), { color: "status-warning", role: "status", wrap: true })
          : undefined,
        backup.started
          ? ui.text(translate("storage.backup.started", { path: backup.folderRelativePath }), {
            color: "status-success",
            role: "status",
            wrap: true,
          })
          : undefined,
      ];
      return ui.col({ w: "full", h: "full", gap: 0 }, [
        ui.col({ grow: 1, minH: 0, scrollY: true, gap: 12, py: 12 }, body),
        ui.divider(),
        ui.row({ gap: 8, justify: "end", align: "center", wrap: true, py: 12 }, [
          ui.button({
            text: translate("storage.backup.close"),
            variant: "neutral",
            size: "normal",
            disabled: backup.folderBusy || backup.estimateBusy || backup.confirming || backup.startBusy,
            onPress: handler(view, () => dialog?.Close?.()),
          }),
          !backup.started
            ? ui.button({
              text: translate(backup.estimateBusy ? "storage.backup.estimating" : "storage.backup.estimate"),
              variant: "neutral",
              size: "normal",
              loading: backup.estimateBusy,
              disabled: !canEstimate,
              onPress: handler(view, () => void estimateBackup()),
            })
            : undefined,
          !backup.started
            ? ui.button({
              text: translate(backup.startBusy || backup.confirming ? "storage.backup.starting" : "storage.backup.start"),
              variant: "contrast",
              size: "normal",
              loading: backup.startBusy || backup.confirming,
              disabled: !canStart,
              onPress: handler(view, () => void startBackup()),
            })
            : undefined,
        ]),
      ]);
    });
  }

  function renderStorageActions(view, directory) {
    const dialogAvailable = typeof ctx.AddDialog === "function" && typeof dialog?.Open === "function";
    const cleanup = state.storage.cleanup;
    const backup = state.storage.backup;
    return ui.col({ gap: 8 }, [
      ui.text(translate("storage.management.actions"), { color: "text-strong", weight: "medium", role: "heading" }),
      ui.row({ gap: 8, wrap: true }, [
        ui.button({
          text: translate("storage.management.cleanup"),
          icon: "trash-2",
          variant: "neutral",
          size: "normal",
          loading: cleanup.previewLoading || cleanup.executeBusy,
          disabled: !dialogAvailable || cleanup.previewLoading || cleanup.confirming || cleanup.executeBusy,
          onPress: handler(view, openCleanupDialog),
        }),
        ui.button({
          text: translate("storage.management.backup"),
          icon: "archive",
          variant: "neutral",
          size: "normal",
          loading: backupBusy(backup),
          disabled: !dialogAvailable || backupBusy(backup),
          onPress: handler(view, () => openBackupDialog(directory)),
        }),
      ]),
      !dialogAvailable
        ? ui.text(translate("state.serverUnavailable"), { color: "text-weak", role: "status", wrap: true })
        : undefined,
    ]);
  }

  function renderStoragePanel(view, panelProps = {}) {
    return memo(view, `${PANEL.storage}:${panelProps?.directory || ""}`, () => ui.col(
      { w: "full", h: "full", pad: 16, gap: 16, fill: "bg-base", scrollY: true },
      [
        header(translate("storage.management.title"), translate("storage.management.description")),
        ui.row({ gap: 8, wrap: true }, [
          retryButton(
            view,
            translate("storage.common.retry"),
            () => {
              void loadStorageSnapshot(true);
              void loadStorageSettings();
              void loadStorageSchedule();
            },
            state.storage.snapshotLoading,
          ),
          ui.button({
            text: translate("storage.management.openSettings"),
            icon: "settings",
            variant: "ghost",
            size: "normal",
            onPress: handler(view, openSettings),
          }),
        ]),
        renderStorageSummary(view),
        ui.text(translate("storage.management.policies"), {
          color: "text-strong",
          weight: "medium",
          role: "heading",
        }),
        state.storage.schedule
          ? ui.col({ gap: 8 }, [
            ui.text(scheduleStatusText(state.storage.schedule), { color: "text-weak", role: "status", wrap: true }),
            state.storage.schedule.mode === "auto"
              ? ui.text(translate("storage.schedule.autoConfigured"), {
                color: "status-warning",
                role: "status",
                wrap: true,
              })
              : undefined,
          ])
          : errorText(state.storage.scheduleError),
        state.storage.historyError && state.storage.history
          ? ui.text(translate("storage.schedule.historyFailed"), { color: "status-warning", role: "status", wrap: true })
          : undefined,
        ui.row({ gap: 8, justify: "between", align: "center", wrap: true }, [
          ui.text(translate("storage.schedule.history"), { color: "text-strong", weight: "medium", role: "heading" }),
          disclosureButton(
            view,
            `storage.schedule.history.${state.storage.expandedHistory ? "hide" : "show"}`,
            state.storage.expandedHistory,
            () => {
              state.storage.expandedHistory = !state.storage.expandedHistory;
              changed();
            },
          ),
        ]),
        state.storage.expandedHistory && !Array.isArray(state.storage.history)
          ? state.storage.historyLoading
            ? ui.row({ gap: 8, align: "center" }, [
              ui.loader({ label: translate("state.loading") }),
              ui.text(translate("storage.schedule.historyLoading"), { color: "text-weak", role: "status" }),
            ])
            : ui.col({ gap: 8 }, [
              errorText(state.storage.historyError),
              retryButton(view, translate("storage.common.retry"), () => loadStorageSchedule(), state.storage.historyLoading),
            ])
          : undefined,
        state.storage.expandedHistory && Array.isArray(state.storage.history)
          ? ui.settingsList({ w: "full" }, state.storage.history.slice().reverse().slice(0, 3).map((run, index) =>
            settingsRow(
              view,
              `storage-panel-history-${run.ranAt || index}`,
              date(Number(run.ranAt) || 0),
              scheduleAuditSummary(run),
              ui.text(storageBytes(Number(run.freedBytes) || 0), { color: "text-base", tabular: true }),
            ),
          ))
          : undefined,
        renderStorageActions(view, panelProps?.directory),
      ],
    ));
  }

  function renderSettingsPage(view) {
    return memo(view, SETTINGS_PAGE, () => ui.col({ w: "full", gap: 20 }, [
      ui.col({ gap: 8 }, [
        ui.text(translate("provider.preferences.title"), { color: "text-strong", weight: "medium", role: "heading" }),
        renderProviderSettings(view),
      ]),
      ui.col({ gap: 8 }, [
        ui.text(translate("provider.failover.title"), { color: "text-strong", weight: "medium", role: "heading" }),
        renderFailoverSettings(view),
      ]),
      ui.col({ gap: 8 }, [
        ui.text(translate("storage.management.title"), { color: "text-strong", weight: "medium", role: "heading" }),
        renderStorageSettings(view),
      ]),
    ]));
  }

  if (typeof ctx.AddDialog === "function") {
    ctx.AddDialog({
      id: CLEANUP_DIALOG,
      title: translate("storage.cleanup.title"),
      size: "large",
      render: renderCleanupDialog,
    });
    ctx.AddDialog({
      id: BACKUP_DIALOG,
      title: translate("storage.backup.title"),
      size: "large",
      render: renderBackupDialog,
    });
  }

  if (typeof ctx.AddPanel === "function") {
    ctx.AddPanel({
      id: PANEL.analytics,
      title: translate("provider.analytics.title"),
      description: translate("provider.analytics.description"),
      icon: "chart-column",
      order: 70,
      wide: true,
      render: renderAnalyticsPanel,
      onFocus: () => {
        void loadProviders(false);
        void loadFailover();
        void loadAnalytics();
      },
    });
    ctx.AddPanel({
      id: PANEL.storage,
      title: translate("storage.management.title"),
      description: translate("storage.management.description"),
      icon: "database",
      order: 80,
      wide: true,
      render: renderStoragePanel,
      onFocus: () => {
        void loadStorageSnapshot(false);
        void loadStorageSettings();
        void loadStorageSchedule();
      },
    });
  }

  if (typeof ctx.AddSettingsPage === "function") {
    ctx.AddSettingsPage({
      id: SETTINGS_PAGE,
      title: translate("provider.storageSettings.title"),
      description: translate("provider.storageSettings.description"),
      icon: "settings",
      entries: [
        {
          id: "provider-usage-preferences",
          title: translate("provider.preferences.title"),
          description: translate("provider.preferences.description"),
          keywords: "quota composer providers",
        },
        {
          id: "provider-failover-settings",
          title: translate("provider.failover.title"),
          description: translate("provider.failover.description"),
          keywords: "quota account fallback model scheduled",
        },
        {
          id: "storage-retention-settings",
          title: translate("storage.retention.title"),
          description: translate("storage.management.description"),
          keywords: "retention logs tool output",
        },
        {
          id: "storage-schedule-settings",
          title: translate("storage.schedule.title"),
          description: translate("storage.schedule.history"),
          keywords: "cleanup schedule history",
        },
      ],
      render: renderSettingsPage,
    });
  }

  if (typeof ctx.AddCommand === "function") {
    ctx.AddCommand({
      id: "open-provider-analytics",
      title: translate("provider.analytics.title"),
      section: "navigation",
      run: () => openPanel(PANEL.analytics),
    });
    ctx.AddCommand({
      id: "open-storage-management",
      title: translate("storage.management.title"),
      section: "navigation",
      run: () => openPanel(PANEL.storage),
    });
  }

  if (typeof ctx.AddMenuItem === "function") {
    ctx.AddMenuItem({
      menu: "session.panel",
      id: "open-provider-analytics",
      title: translate("provider.analytics.title"),
      icon: "chart-column",
      order: 70,
      primary: true,
      run: (sessionId) => openPanel(PANEL.analytics, sessionId),
    });
    ctx.AddMenuItem({
      menu: "session.panel",
      id: "open-storage-management",
      title: translate("storage.management.title"),
      icon: "database",
      order: 80,
      primary: true,
      run: (sessionId) => openPanel(PANEL.storage, sessionId),
    });
  }

  void loadProviders(false);
  void loadFailover();
  void loadStorageSnapshot(false);
  void loadStorageSettings();
  void loadStorageSchedule();

  const connections = [];
  try {
    if (ctx.Disposing?.Connect) {
      connections.push(ctx.Disposing.Connect(() => {
        stopped = true;
        changed();
        for (const connection of connections) connection?.Disconnect?.();
      }));
    }
  } catch {
    // The host disconnects subscriptions when the window half is disposed.
  }

  return {
    panelIds: PANEL,
    settingsPageId: SETTINGS_PAGE,
    refresh: () => Promise.all([
      loadProviders(true),
      loadFailover(),
      loadAnalytics(state.analytics.range, state.analytics.sessionID),
      loadStorageSnapshot(true),
      loadStorageSettings(),
      loadStorageSchedule(),
    ]),
    dispose() {
      stopped = true;
      for (const connection of connections) connection?.Disconnect?.();
    },
  };
}

registerProviderStorageUi.copyProposals = COPY_PROPOSALS;
registerProviderStorageUi.panelIds = PANEL;
registerProviderStorageUi.settingsPageId = SETTINGS_PAGE;

module.exports = registerProviderStorageUi;
